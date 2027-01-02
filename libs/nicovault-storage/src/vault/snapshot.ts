import type { VaultSnapshot } from "@nicovault/schema";
import { Array as Arr, Effect, Stream, Struct, pipe } from "effect";

import {
  OVERRIDES,
  PREDICATES,
  VERDICTS,
  VIDEOS,
  VIEWS,
  mutations,
  readableRowsOf,
} from "#/vault-db/index.ts";
import type { VaultDb } from "#/vault-db/index.ts";

/** @hime5 storage.snapshot.reads */
const READS = {
  videos: readableRowsOf(VIDEOS),
  predicates: readableRowsOf(PREDICATES),
  views: readableRowsOf(VIEWS),
  verdicts: readableRowsOf(VERDICTS),
  overrides: readableRowsOf(OVERRIDES),
};

/** @hime5 storage.snapshot.at-once */
const AT_ONCE = { concurrency: "unbounded" } as const;

/** @hime5 storage.snapshot.empty */
const EMPTY: typeof VaultSnapshot.Type = {
  videos: [],
  predicates: [],
  views: [],
  verdicts: [],
  overrides: [],
};

/** @hime5 storage.snapshot.read-snapshot */
export const readSnapshot = Effect.all(READS, AT_ONCE);

/** @hime5 storage.snapshot.snapshots */
const snapshots = mutations.pipe(
  Stream.chunks,
  Stream.mapAccumEffect(
    () => EMPTY,
    Effect.fn(function* reload(known, scopes) {
      const changed = pipe(scopes, Arr.flatten, Arr.dedupe);
      const found = yield* Effect.all(pipe(READS, Struct.pick(changed)), AT_ONCE);
      const next: typeof VaultSnapshot.Type = { ...known, ...found };
      return [next, [next]] as const;
    }),
  ),
);

/** @hime5 storage.snapshot.watch-snapshots */
export const watchSnapshots = Effect.context<VaultDb>().pipe(
  Effect.map((context) => snapshots.pipe(Stream.provideContext(context))),
);
