import { Clock, Effect, Option, Record, Schema, Stream, pipe } from "effect";

import { exclusively } from "#/exclusively/index.ts";
import { storedValue } from "#/extension-area/index.ts";
import type { ExtensionArea } from "#/extension-area/index.ts";
import { VaultDb } from "#/vault-db/index.ts";

/** @hime5 storage.plays.key */
const KEY = "plays";

/** @hime5 storage.plays.stored */
const stored = storedValue(KEY, Schema.Record(Schema.String, Schema.Int));

/** @hime5 storage.vault.plays.plays */
type Plays = Readonly<Record<string, number>>;

/** @hime5 storage.plays.or-none */
const orNone = Option.getOrElse((): Plays => ({}));

export const notePlay = Effect.fn(function* notePlay(videoId: string) {
  const { videos } = yield* VaultDb;
  const video = yield* videos.row(videoId);
  if (Option.isNone(video)) {
    return;
  }
  const at = yield* Clock.currentTimeMillis;
  const known = yield* stored.read;
  yield* stored.write({ ...pipe(known, orNone), [videoId]: at });
}, exclusively(KEY));

/** @hime5 storage.plays.read-plays */
export const readPlays = stored.read.pipe(Effect.map(orNone));

const later = (known: number, restored: number): number => Math.max(known, restored);

export const restorePlays = Effect.fn(function* restorePlays(plays: Plays) {
  const known = yield* readPlays;
  yield* stored.write(pipe(known, Record.union(plays, later)));
}, exclusively(KEY));

/** @hime5 storage.plays.plays */
const plays = stored.values.pipe(Stream.map(orNone));

/** @hime5 storage.plays.watch-plays */
export const watchPlays = Effect.context<ExtensionArea>().pipe(
  Effect.map((context) => plays.pipe(Stream.provideContext(context))),
);
