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
const Page = Schema.Struct({ items: Schema.Array(Schema.Unknown), hasNext: Schema.Boolean });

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

const taggedError = Schema.TaggedError;

export class ListUnread extends taggedError<ListUnread, { readonly brand: unique symbol }>()(
  "ListUnread",
  { message: Schema.String },
) {}

const mylistPage = Effect.fn(function* mylistPage(path: string, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${path}`, { urlParams: { page, pageSize: PAGE_SIZE } });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(MylistResponse));
  return data.mylist;
});

const watchLaterPage = Effect.fn(function* watchLaterPage(path: string, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${path}`, {
    urlParams: { sortKey: "addedAt", sortOrder: "desc", page, pageSize: PAGE_SIZE },
  });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(WatchLaterResponse));
  return data.watchLater;
});

const pathOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    WatchLater: () => "/v1/users/me/watch-later",
    Mylist: ({ id }) => `/v1/users/me/mylists/${String(id)}`,
  });

const pageOf = Effect.fn(function* pageOf(source: typeof SourceList.Type, page: number) {
  const path = pathOf(source);
  const read = SourceList.match(source, {
    WatchLater: () => watchLaterPage(path, page),
    Mylist: () => mylistPage(path, page),
  });
  return yield* read.pipe(
    Effect.mapError(({ message }) =>
      ListUnread.make({ message: `GET ${path}?page=${String(page)} ${message}` }),
    ),
  );
});

const decodeItem = Schema.decodeUnknownResult(ListItem);

/** @hime5 extension.fetch-lists.listed */
export type Listed = Readonly<{
  videos: readonly (typeof VideoRecord.Type)[];
  unread: readonly string[];
}>;

/** @stability unstable */
export const videosIn = (
  source: typeof SourceList.Type,
): Stream.Stream<Listed, ListUnread, HttpClient.HttpClient> =>
  Stream.paginate(
    FIRST_PAGE,
    Effect.fn(function* paged(page) {
      const { hasNext, items } = yield* pageOf(source, page);
      const at = yield* Clock.currentTimeMillis;
      const decoded = pipe(
        items,
        Arr.map((item) => decodeItem(item)),
      );
      const videos = pipe(
        decoded,
        Arr.getSuccesses,
        Arr.map((item) => recordFromListItem({ item, at })),
      );
      const unread = pipe(
        decoded,
        Arr.getFailures,
        Arr.map(({ message }) => message),
      );
      const following = pipe(
        Option.some(page + NEXT),
        Option.filter(() => hasNext),
      );
      return [[{ videos, unread }], following] as const;
    }),
  );
