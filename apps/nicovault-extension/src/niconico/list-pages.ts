import { Effect, Schema } from "effect";
import { HttpClientResponse } from "effect/http";

import { API, apiClient } from "./niconico-client.ts";

/** @hime5 extension.fetch-lists.page-size */
const PAGE_SIZE = 100;

/** @hime5 extension.fetch-lists.page */
export const Page = Schema.Struct({
  items: Schema.Array(Schema.Unknown),
  hasNext: Schema.Boolean,
});

/** @hime5 extension.fetch-lists.mylist-response */
const MylistResponse = Schema.Struct({ data: Schema.Struct({ mylist: Page }) });

/** @stability unstable */
export const mylistPage = Effect.fn(function* mylistPage(path: string, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${path}`, { urlParams: { page, pageSize: PAGE_SIZE } });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(MylistResponse));
  return data.mylist;
});

/** @hime5 extension.fetch-lists.watch-later-response */
const WatchLaterResponse = Schema.Struct({ data: Schema.Struct({ watchLater: Page }) });

/** @stability unstable */
export const watchLaterPage = Effect.fn(function* watchLaterPage(path: string, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${path}`, {
    urlParams: { sortKey: "addedAt", sortOrder: "desc", page, pageSize: PAGE_SIZE },
  });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(WatchLaterResponse));
  return data.watchLater;
});
