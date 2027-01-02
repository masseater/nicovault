import { Effect, Schema, Stream } from "effect";
import { Query } from "effect/ui";

import { MylistFollowing } from "#/mylist-following/index.ts";

/** @stability experimental */
export class WatchFollowing extends Query.StreamService<WatchFollowing>()(
  "nicovault/WatchFollowing",
  { success: Schema.Boolean },
) {}

/**
 * @hime5 extension.watch-following.watch-following-layer
 * @stability experimental
 */
export const watchFollowingLayer = WatchFollowing.toLayer(
  MylistFollowing.pipe(
    Effect.map(
      ({ isOn }) =>
        (): Stream.Stream<boolean> =>
          isOn.pipe(Stream.orDie),
    ),
  ),
);
