import { recordFromListItem } from "@nicovault/core";
import { ListItem } from "@nicovault/schema";
import type { VideoRecord } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Option, Schema, Stream, pipe } from "effect";
import { HttpClientResponse } from "effect/http";
import type { HttpClient } from "effect/http";

import { API, apiClient } from "./niconico-client.ts";

/** @hime5 extension.fetch-lists.page-size */
const PAGE_SIZE = 100;

/** @hime5 extension.fetch-lists.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.fetch-lists.next */
const NEXT = 1;

/** @hime5 extension.fetch-lists.mylist */
const Mylist = Schema.Struct({
  id: Schema.Int,
  name: Schema.String,
  itemsCount: Schema.Int,
});

/** @hime5 extension.fetch-lists.source-list */
export const SourceList = Schema.TaggedUnion({
  WatchLater: {},
  Mylist: { id: Schema.Int, name: Schema.String, count: Schema.Int },
});

/** @hime5 extension.fetch-lists.mylists-response */
const MylistsResponse = Schema.Struct({
  data: Schema.Struct({ mylists: Schema.Array(Mylist) }),
});

/** @hime5 extension.fetch-lists.page */
const Page = Schema.Struct({ items: Schema.Array(ListItem), hasNext: Schema.Boolean });

/** @hime5 extension.fetch-lists.mylist-response */
const MylistResponse = Schema.Struct({ data: Schema.Struct({ mylist: Page }) });

/** @hime5 extension.fetch-lists.watch-later-response */
const WatchLaterResponse = Schema.Struct({ data: Schema.Struct({ watchLater: Page }) });

/** @stability unstable */
export const fetchMylists = Effect.fn(function* fetchMylists() {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}/v1/users/me/mylists`);
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(MylistsResponse));
  return pipe(
    data.mylists,
    Arr.map(({ id, itemsCount, name }) =>
      SourceList.cases.Mylist.make({ id, name, count: itemsCount }),
    ),
  );
});

const mylistPage = Effect.fn(function* mylistPage(id: number, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}/v1/users/me/mylists/${String(id)}`, {
    urlParams: { page, pageSize: PAGE_SIZE },
  });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(MylistResponse));
  return data.mylist;
});

const watchLaterPage = Effect.fn(function* watchLaterPage(page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}/v1/users/me/watch-later`, {
    urlParams: { sortKey: "addedAt", sortOrder: "desc", page, pageSize: PAGE_SIZE },
  });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(WatchLaterResponse));
  return data.watchLater;
});

const pageOf = (source: typeof SourceList.Type, page: number): ReturnType<typeof watchLaterPage> =>
  SourceList.match(source, {
    WatchLater: () => watchLaterPage(page),
    Mylist: ({ id }) => mylistPage(id, page),
  });

/** @stability unstable */
export const videosIn = (
  source: typeof SourceList.Type,
): Stream.Stream<
  readonly (typeof VideoRecord.Type)[],
  Effect.Error<ReturnType<typeof watchLaterPage>>,
  HttpClient.HttpClient
> =>
  Stream.paginate(
    FIRST_PAGE,
    Effect.fn(function* paged(page) {
      const { hasNext, items } = yield* pageOf(source, page);
      const at = yield* Clock.currentTimeMillis;
      const records = pipe(
        items,
        Arr.map((item) => recordFromListItem({ item, at })),
      );
      const following = pipe(
        Option.some(page + NEXT),
        Option.filter(() => hasNext),
      );
      return [[records], following] as const;
    }),
  );
