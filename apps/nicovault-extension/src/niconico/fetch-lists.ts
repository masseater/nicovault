import { Array as Arr, Clock, Effect, Option, Schema, Stream, pipe } from "effect";
import type { HttpClient } from "effect/http";

import { readLiked } from "./fetch-likes.ts";
import type { NiconicoFailed } from "./niconico-failed.ts";
import type { Listed } from "./niconico.ts";
import { recordFromListItem } from "./normalize.ts";
import { SourceItem } from "./payload.ts";
import { SourceList } from "./source-list.ts";
import { pageOf } from "./source-pages.ts";

/** @hime5 extension.fetch-lists.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.fetch-lists.page-step */
const PAGE_STEP = 1;

const decodeItem = Schema.decodeUnknownResult(SourceItem);

const readerOf = (source: typeof SourceList.Type): typeof readLiked => {
  if (SourceList.guards.Likes(source)) {
    return readLiked;
  }
  return (item) => decodeItem(item);
};

const unreadText = (unread: readonly string[]): readonly string[] =>
  pipe(
    Arr.head(unread),
    Option.map((first) => `${unread.length.toLocaleString()} 件を読めませんでした ${first}`),
    Option.toArray,
  );

/** @stability unstable */
export const videosIn = (
  source: typeof SourceList.Type,
): Stream.Stream<Listed, NiconicoFailed, HttpClient.HttpClient> =>
  Stream.paginate(
    FIRST_PAGE,
    Effect.fn(function* paged(page) {
      const { cut, hasNext, items } = yield* pageOf(source, page);
      const at = yield* Clock.currentTimeMillis;
      const decoded = pipe(items, Arr.map(readerOf(source)));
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
        Option.some(page + PAGE_STEP),
        Option.filter(() => hasNext),
      );
      return [[{ videos, troubles: [...unreadText(unread), ...cut] }], following] as const;
    }),
  );
