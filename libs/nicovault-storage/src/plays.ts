import { Clock, Effect, Option, Schema, Stream, pipe } from "effect";

import { areaValuesOf } from "./area-values.ts";
import { exclusively } from "./exclusively.ts";
import { ExtensionArea } from "./extension-area.ts";
import { VIDEOS, VaultDb } from "./vault-db.ts";

/** @hime5 storage.plays.key */
const KEY = "plays";

/** @hime5 storage.plays.plays */
const Plays = Schema.Record(Schema.String, Schema.Int);

const decoded = Schema.decodeUnknownOption(Plays);

const known = (stored: unknown): typeof Plays.Type =>
  pipe(
    decoded(stored),
    Option.getOrElse(() => ({})),
  );

export const notePlay = Effect.fn(function* notePlay(videoId: string) {
  const area = yield* ExtensionArea;
  const database = yield* VaultDb;
  const video = yield* database.row(VIDEOS, videoId);
  if (Option.isNone(video)) {
    return;
  }
  const at = yield* Clock.currentTimeMillis;
  const stored = yield* area.read(KEY);
  yield* area.write(KEY, { ...known(stored), [videoId]: at });
}, exclusively(KEY));

/** @stability unstable */
export const playsOf = (
  area: ExtensionArea["Service"],
): Stream.Stream<typeof Plays.Type, Effect.Error<ReturnType<typeof area.read>>> =>
  pipe(areaValuesOf(area, KEY), Stream.map(known));
