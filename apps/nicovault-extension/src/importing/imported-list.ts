import { String as Str, pipe } from "effect";

import { SourceList } from "#/niconico/index.ts";

/** @hime5 extension.import-job.mylist-prefix */
const MYLIST_PREFIX = "mylist-";

export const listFor = (
  source: typeof SourceList.Type,
): Readonly<{ viewId: string; name: string }> =>
  SourceList.match(source, {
    Likes: () => ({ viewId: "likes", name: "いいねした動画" }),
    WatchLater: () => ({ viewId: "watch-later", name: "あとで見る" }),
    Mylist: ({ id, name }) => ({ viewId: `${MYLIST_PREFIX}${String(id)}`, name }),
  });

export const isFromMylist = (viewId: string): boolean =>
  pipe(viewId, Str.startsWith(MYLIST_PREFIX));
