import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Stream } from "effect";

import { mylistFollowing } from "#/mylist-following/index.ts";
import { WatchFollowing } from "#/vault/session/index.ts";

/**
 * @hime5 extension.watch-following.watch-following-layer
 * @stability experimental
 */
export const watchFollowingLayer = WatchFollowing.toLayer(
  Effect.context<ExtensionArea>().pipe(
    Effect.map(
      (context) => (): Stream.Stream<boolean> =>
        mylistFollowing.pipe(Stream.provideContext(context), Stream.orDie),
    ),
  ),
);
