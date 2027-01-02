import { Array as Arr, Effect, Option, Schema, Stream, pipe } from "effect";
import { HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClient, HttpClientError } from "effect/http";

import { explaining } from "./explain.ts";
import { mylistPage } from "./list-pages.ts";
import { API, apiClient, statusOf } from "./niconico-client.ts";
import { SourceList } from "./source-list.ts";

/** @hime5 extension.own-mylist.mylists */
const MYLISTS = "/v1/users/me/mylists";

/** @hime5 extension.own-mylist.conflict */
const CONFLICT = 409;

/** @hime5 extension.own-mylist.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.mylists.next */
const NEXT = 1;

/** @hime5 extension.own-mylist.created */
const Created = Schema.Struct({ data: Schema.Struct({ mylistId: Schema.Int }) });

/** @hime5 extension.own-mylist.entry */
const Entry = Schema.Struct({ itemId: Schema.Int, watchId: Schema.String });

/** @hime5 extension.fetch-lists.mylist */
const Mylist = Schema.Struct({
  id: Schema.Int,
  name: Schema.String,
  itemsCount: Schema.Int,
});

/** @hime5 extension.fetch-lists.mylists-response */
const MylistsResponse = Schema.Struct({
  data: Schema.Struct({ mylists: Schema.Array(Mylist) }),
});

/** @stability unstable */
export const fetchMylists = Effect.fn(function* fetchMylists() {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${MYLISTS}`);
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(MylistsResponse));
  return pipe(
    data.mylists,
    Arr.map(({ id, itemsCount, name }) =>
      SourceList.cases.Mylist.make({ id, name, count: itemsCount }),
    ),
  );
}, Effect.catchTags(explaining));

const asked = Effect.fn(function* asked(request: HttpClientRequest.HttpClientRequest) {
  const client = yield* apiClient;
  return yield* client.execute(request);
});

const isThere = (error: HttpClientError.HttpClientError): boolean =>
  pipe(statusOf(error), Option.contains(CONFLICT));

/** @stability unstable */
export const createMylist = Effect.fn(function* createMylist(name: string) {
  const response = yield* pipe(
    HttpClientRequest.post(`${API}${MYLISTS}`),
    HttpClientRequest.bodyUrlParams({
      name,
      description: "",
      isPublic: "false",
      defaultSortKey: "addedAt",
      defaultSortOrder: "desc",
    }),
    asked,
  );
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(Created));
  return data.mylistId;
}, Effect.catchTags(explaining));

/** @stability unstable */
export const putInMylist = Effect.fn(
  function* putInMylist(mylistId: number, videoId: string) {
    yield* pipe(
      HttpClientRequest.post(`${API}${MYLISTS}/${String(mylistId)}/items`),
      HttpClientRequest.setUrlParams({ itemId: videoId }),
      asked,
      Effect.asVoid,
      Effect.catchIf(isThere, () => Effect.void),
    );
  },
  Effect.catchTag("HttpClientError", explaining.HttpClientError),
);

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

/** @stability unstable */
export const takeOutOfMylist = Effect.fn(function* takeOutOfMylist(
  mylistId: number,
  videoId: string,
) {
  const path = `${MYLISTS}/${String(mylistId)}`;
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
        Effect.asVoid,
        Effect.catchIf(isThere, () => Effect.void),
      ),
    { concurrency: 1, discard: true },
  );
}, Effect.catchTags(explaining));
