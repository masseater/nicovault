import { watchPlays } from "@nicovault/storage";
import { Clock, Effect, Stream } from "effect";

import { WatchPlays } from "#/vault/session/index.ts";
import type { Plays } from "#/vault/session/index.ts";

/**
 * @hime5 extension.watch-plays.watch-plays-layer
 * @stability experimental
 */
export const watchPlaysLayer = WatchPlays.toLayer(
  Effect.gen(function* watching() {
    const plays = yield* watchPlays;
    const openedAt = yield* Clock.currentTimeMillis;
    return (): Stream.Stream<Plays> =>
      plays.pipe(
        Stream.map((lastAt) => ({ lastAt, openedAt })),
        Stream.orDie,
      );
  }),
);
