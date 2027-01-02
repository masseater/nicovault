import { Schema } from "effect";
import { Query } from "effect/ui";

/** @hime5 extension.plays-query.plays */
const PlaysSinceOpened = Schema.Struct({
  lastAt: Schema.Record(Schema.String, Schema.Int),
  openedAt: Schema.Int,
});

export type Plays = typeof PlaysSinceOpened.Type;

/** @stability experimental */
export class WatchPlays extends Query.StreamService<WatchPlays>()("nicovault/WatchPlays", {
  success: PlaysSinceOpened,
}) {}
