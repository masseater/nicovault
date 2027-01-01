import { ExtensionArea, playsOf } from "@nicovault/storage";
import { Clock, Effect, Schema, Stream } from "effect";
import { Query } from "effect/ui";

/** @hime5 extension.watch-plays.found */
const Found = Schema.Struct({
  lastAt: Schema.Record(Schema.String, Schema.Int),
  openedAt: Schema.Int,
});

export type Plays = typeof Found.Type;

/** @stability experimental */
export class WatchPlays extends Query.StreamService<WatchPlays>()("nicovault/WatchPlays", {
  success: Found,
}) {}

/**
 * @hime5 extension.watch-plays.watch-plays-layer
 * @stability experimental
 */
export const watchPlaysLayer = WatchPlays.toLayer(
  Effect.gen(function* watching() {
    const area = yield* ExtensionArea;
    const openedAt = yield* Clock.currentTimeMillis;
    return (): Stream.Stream<Plays> =>
      playsOf(area).pipe(
        Stream.map((lastAt) => ({ lastAt, openedAt })),
        Stream.orDie,
      );
  }),
);
