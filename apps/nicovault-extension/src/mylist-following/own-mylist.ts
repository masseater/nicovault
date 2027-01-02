import { storedValue } from "@nicovault/storage/extension-area";
import { Array as Arr, Effect, Option, Order, Predicate, Schema, Stream, pipe } from "effect";
import { HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClient, HttpClientError } from "effect/http";

import { API, apiClient, fetchMylists, isPassing, mylistPage } from "#/niconico/index.ts";
import type { SourceList } from "#/niconico/index.ts";

/** @hime5 extension.own-mylist.name */
const NAME = "NicoVault";

/** @hime5 extension.own-mylist.own-name */
const OWN_NAME = /^NicoVault(?: \d+)?$/u;

/** @hime5 extension.own-mylist.mylists */
const MYLISTS = "/v1/users/me/mylists";

/** @hime5 extension.own-mylist.full */
const FULL = "REACHED_LIMIT_BY_MYLIST";

/** @hime5 extension.own-mylist.conflict */
const CONFLICT = 409;

/** @hime5 extension.own-mylist.unauthorized */
const UNAUTHORIZED = 401;

/** @hime5 extension.own-mylist.logged-out */
export const LOGGED_OUT = "LOGGED_OUT";

/** @hime5 extension.own-mylist.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.own-mylist.next */
const NEXT = 1;

/** @hime5 extension.own-mylist.refusal */
const Refusal = Schema.Struct({ meta: Schema.Struct({ errorCode: Schema.String }) });

/** @hime5 extension.own-mylist.created */
const Created = Schema.Struct({ data: Schema.Struct({ mylistId: Schema.Int }) });

/** @hime5 extension.own-mylist.entry */
const Entry = Schema.Struct({ itemId: Schema.Int, watchId: Schema.String });

type Mylist = typeof SourceList.cases.Mylist.Type;

const taggedError = Schema.TaggedError;

export class MylistRefused extends taggedError<MylistRefused, { readonly brand: unique symbol }>()(
  "MylistRefused",
  { code: Schema.String, isPassing: Schema.Boolean },
) {}

const codeIn = Effect.fn(function* codeIn(response: HttpClientResponse.HttpClientResponse) {
  const unexplained = Effect.succeed(String(response.status));
  return yield* response.pipe(
    HttpClientResponse.schemaBodyJson(Refusal),
    Effect.map(({ meta }) => meta.errorCode),
    Effect.catchTags({ HttpClientError: () => unexplained, SchemaError: () => unexplained }),
  );
});

const refused = Effect.fn(function* refused(failure: HttpClientError.HttpClientError) {
  const { reason } = failure;
  if (!("response" in reason)) {
    return yield* MylistRefused.make({ code: reason.message, isPassing: isPassing(failure) });
  }
  const { response } = reason;
  if (response.status === CONFLICT) {
    return response;
  }
  if (response.status === UNAUTHORIZED) {
    return yield* MylistRefused.make({ code: LOGGED_OUT, isPassing: true });
  }
  const code = yield* codeIn(response);
  return yield* MylistRefused.make({ code, isPassing: isPassing(failure) });
});

const asked = Effect.fn(function* asked(request: HttpClientRequest.HttpClientRequest) {
  const client = yield* apiClient;
  return yield* client.execute(request).pipe(Effect.catchTag("HttpClientError", refused));
});

/** @hime5 extension.own-mylist.stored-ids */
const storedIds = storedValue("ownMylistIds", Schema.Array(Schema.Int));

/** @hime5 extension.own-mylist.remembered */
const remembered = storedIds.read.pipe(Effect.map(Option.getOrElse((): readonly number[] => [])));

const remember = Effect.fn(function* remember(mylistId: number) {
  const known = yield* remembered;
  yield* storedIds.write(pipe(known, Arr.union([mylistId])));
});

const ownMylists = Effect.fn(function* ownMylists() {
  const ids = yield* remembered;
  const mylists = yield* fetchMylists().pipe(
    Effect.catchTag("HttpClientError", (error) =>
      refused(error).pipe(Effect.as<readonly Mylist[]>([])),
    ),
  );
  return pipe(
    mylists,
    Arr.filter(({ id, name }) => ids.includes(id) || OWN_NAME.test(name)),
    Arr.sortWith(({ id }) => id, Order.flip(Order.Number)),
  );
});

const nameAfter = (known: readonly Mylist[]): string =>
  Arr.match(known, {
    onEmpty: () => NAME,
    onNonEmpty: ({ length }) => `${NAME} ${String(length + NEXT)}`,
  });

const create = Effect.fn(function* create(known: readonly Mylist[]) {
  const response = yield* pipe(
    HttpClientRequest.post(`${API}${MYLISTS}`),
    HttpClientRequest.bodyUrlParams({
      name: nameAfter(known),
      description: "",
      isPublic: "false",
      defaultSortKey: "addedAt",
      defaultSortOrder: "desc",
    }),
    asked,
  );
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(Created));
  yield* remember(data.mylistId);
  return data.mylistId;
});

const put = (mylistId: number, itemId: string): ReturnType<typeof asked> =>
  pipe(
    HttpClientRequest.post(`${API}${MYLISTS}/${String(mylistId)}/items`),
    HttpClientRequest.setUrlParams({ itemId }),
    asked,
  );

const putInNew = Effect.fn(function* putInNew(known: readonly Mylist[], videoId: string) {
  const mylistId = yield* create(known);
  return yield* put(mylistId, videoId);
});

/** @stability unstable */
export const register = Effect.fn(function* register(videoId: string) {
  const known = yield* ownMylists();
  const intoNew = putInNew(known, videoId);
  yield* Arr.match(known, {
    onEmpty: () => intoNew,
    onNonEmpty: ([{ id }]) =>
      put(id, videoId).pipe(
        Effect.catchIf(
          (error) => Predicate.isTagged(error, "MylistRefused") && error.code === FULL,
          () => intoNew,
        ),
      ),
  });
});

/** @hime5 extension.own-mylist.decode-entry */
const decodeEntry = Schema.decodeUnknownOption(Entry);

const entriesOf = (
  path: string,
): Stream.Stream<
  readonly (typeof Entry.Type)[],
  Effect.Error<ReturnType<typeof mylistPage>>,
  HttpClient.HttpClient
> =>
  Stream.paginate(
    FIRST_PAGE,
    Effect.fn(function* paged(page) {
      const { hasNext, items } = yield* mylistPage(path, page);
      const entries = pipe(
        items,
        Arr.map((item) => decodeEntry(item)),
        Arr.getSomes,
      );
      const following = pipe(
        Option.some(page + NEXT),
        Option.filter(() => hasNext),
      );
      return [[entries], following] as const;
    }),
  );

const takeOut = Effect.fn(function* takeOut({ id }: Mylist, videoId: string) {
  const path = `${MYLISTS}/${String(id)}`;
  const pages = yield* entriesOf(path).pipe(Stream.runCollect);
  const itemIds = pipe(
    pages,
    Arr.flatten,
    Arr.filter(({ watchId }) => watchId === videoId),
    Arr.map(({ itemId }) => String(itemId)),
  );
  yield* Effect.forEach(
    itemIds,
    (itemId) =>
      pipe(
        HttpClientRequest.delete(`${API}${path}/items`),
        HttpClientRequest.setUrlParams({ itemIds: itemId }),
        asked,
      ),
    { concurrency: 1, discard: true },
  );
});

/** @stability unstable */
export const unregister = Effect.fn(function* unregister(videoId: string) {
  const known = yield* ownMylists();
  yield* Effect.forEach(known, (mylist) => takeOut(mylist, videoId), {
    concurrency: 1,
    discard: true,
  });
});
