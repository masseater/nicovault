import { ExtensionArea, mylistFollowingOf } from "@nicovault/storage";
import { Effect, Schema, Stream } from "effect";
import { Query } from "effect/ui";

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
  ExtensionArea.pipe(
    Effect.map((area) => (): Stream.Stream<boolean> => mylistFollowingOf(area).pipe(Stream.orDie)),
  ),
);
