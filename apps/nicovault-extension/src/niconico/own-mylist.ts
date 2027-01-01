import {
  Array as Arr,
  Effect,
  Option,
  Order,
  Predicate,
  Schema,
  Semaphore,
  Stream,
  pipe,
} from "effect";
import { HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClient, HttpClientError } from "effect/http";

import { fetchMylists, mylistPage } from "./fetch-lists.ts";
import type { SourceList } from "./fetch-lists.ts";
import { API, apiClient } from "./niconico-client.ts";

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

/** @hime5 extension.own-mylist.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.own-mylist.next */
const NEXT = 1;

/** @hime5 extension.own-mylist.one-at-a-time */
const ONE_AT_A_TIME = Semaphore.makeUnsafe(NEXT);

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
  { code: Schema.String },
) {}

const refused = Effect.fn(function* refused({ reason }: HttpClientError.HttpClientError) {
  if (!Predicate.isTagged(reason, "StatusCodeError")) {
    return yield* MylistRefused.make({ code: reason.message });
  }
  const { response } = reason;
  if (response.status === CONFLICT) {
    return response;
  }
  const code = yield* response.pipe(
    HttpClientResponse.schemaBodyJson(Refusal),
    Effect.map(({ meta }) => meta.errorCode),
    Effect.orElseSucceed(() => String(response.status)),
  );
  return yield* MylistRefused.make({ code });
});

const asked = Effect.fn(function* asked(request: HttpClientRequest.HttpClientRequest) {
  const client = yield* apiClient;
  return yield* client.execute(request).pipe(Effect.catchTag("HttpClientError", refused));
});

const ownMylists = Effect.fn(function* ownMylists() {
  const mylists = yield* fetchMylists();
  return pipe(
    mylists,
    Arr.filter(({ name }) => OWN_NAME.test(name)),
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

const register = Effect.fn(function* register(videoId: string) {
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

const unregister = Effect.fn(function* unregister(videoId: string) {
  const known = yield* ownMylists();
  yield* Effect.forEach(known, (mylist) => takeOut(mylist, videoId), {
    concurrency: 1,
    discard: true,
  });
});

const isRefusal = Schema.is(MylistRefused);

const codeOf = (error: Readonly<{ message: string }>): string => {
  if (isRefusal(error)) {
    return error.code;
  }
  return error.message;
};

/** @stability unstable */
export const followSave = Effect.fn(function* followSave(videoId: string, isSaved: boolean) {
  const change = pipe(
    Option.some(register(videoId)),
    Option.filter(() => isSaved),
    Option.getOrElse(() => unregister(videoId)),
  );
  return yield* change.pipe(
    Semaphore.withPermit(ONE_AT_A_TIME),
    Effect.flip,
    Effect.map(codeOf),
    Effect.option,
  );
});
