import type { VaultSnapshot } from "@nicovault/schema";
import { Array as Arr, Effect, Stream, Struct, pipe } from "effect";

import { VaultDb } from "./vault-db/index.ts";

/** @hime5 storage.snapshot.reads */
const reads = VaultDb.pipe(
  Effect.map(({ overrides, predicates, verdicts, videos, views }) => ({
    videos: videos.readable,
    predicates: predicates.readable,
    views: views.readable,
    verdicts: verdicts.readable,
    overrides: overrides.readable,
  })),
);

/** @hime5 storage.snapshot.at-once */
const AT_ONCE = { concurrency: "unbounded" } as const;

/** @hime5 storage.snapshot.unsaved-vault */
const UNSAVED_VAULT: typeof VaultSnapshot.Type = {
  videos: [],
  predicates: [],
  views: [],
  verdicts: [],
  overrides: [],
};

export const readSnapshot = Effect.fn(function* readSnapshot() {
  const tables = yield* reads;
  return yield* Effect.all(tables, AT_ONCE);
});

/** @hime5 storage.snapshot.watch-snapshots */
export const watchSnapshots = Effect.all([VaultDb, reads], AT_ONCE).pipe(
  Effect.map(([{ mutations }, tables]) =>
    mutations.pipe(
      Stream.chunks,
      Stream.mapAccumEffect(
        () => UNSAVED_VAULT,
        Effect.fn(function* reload(known, scopes) {
          const changed = pipe(scopes, Arr.flatten, Arr.dedupe);
          const found = yield* Effect.all(pipe(tables, Struct.pick(changed)), AT_ONCE);
          const next: typeof VaultSnapshot.Type = { ...known, ...found };
          return [next, [next]] as const;
        }),
      ),
    ),
  ),
);
