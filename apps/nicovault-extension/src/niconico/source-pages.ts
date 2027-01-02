import { Effect } from "effect";

import { explaining } from "./explain.ts";
import { LIKES_PATH, likesPage } from "./fetch-likes.ts";
import { mylistPage, watchLaterPage } from "./list-pages.ts";
import type { Page } from "./list-pages.ts";
import { patiently } from "./niconico-client.ts";
import { NiconicoFailed } from "./niconico-failed.ts";
import { SourceList } from "./source-list.ts";

/** @hime5 extension.fetch-lists.found */
type Found = typeof Page.Type & Readonly<{ cut: readonly string[] }>;

const pathOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => LIKES_PATH,
    WatchLater: () => "/v1/users/me/watch-later",
    Mylist: ({ id }) => `/v1/users/me/mylists/${String(id)}`,
  });

const uncut = ({ hasNext, items }: typeof Page.Type): Found => ({ hasNext, items, cut: [] });

/** @stability unstable */
export const pageOf = Effect.fn(function* pageOf(source: typeof SourceList.Type, page: number) {
  const path = pathOf(source);
  const read = SourceList.match(source, {
    Likes: () => likesPage(path, page),
    WatchLater: () => watchLaterPage(path, page).pipe(Effect.map(uncut)),
    Mylist: () => mylistPage(path, page).pipe(Effect.map(uncut)),
  });
  return yield* patiently(read).pipe(
    Effect.catchTags(explaining),
    Effect.mapError(({ code, isHeld, isPassing, message, reason }) =>
      NiconicoFailed.make({
        reason,
        code,
        isHeld,
        isPassing,
        message: `GET ${path}?page=${String(page)} ${message}`,
      }),
    ),
  );
});
