import { Array as Arr, Effect, pipe } from "effect";

import { VaultDb } from "#/vault-db/index.ts";

import { projectWhileLocked } from "./project-saved-ids.ts";
import { inWriteLock } from "./write-lock.ts";

const isOfVideos =
  (videoIds: ReadonlySet<IDBValidKey>) =>
  (key: IDBValidKey): boolean =>
    Arr.isArray(key) &&
    pipe(
      key,
      Arr.some((part) => videoIds.has(part)),
    );

export const purgeVideos = Effect.fn(function* purgeVideos(videoIds: readonly string[]) {
  const { commitUndoably, overrides, verdicts, videos } = yield* VaultDb;
  const purged: ReadonlySet<IDBValidKey> = new Set(videoIds);
  const judged = yield* verdicts.keys;
  const placed = yield* overrides.keys;
  const ofVideos = (keys: readonly IDBValidKey[]): readonly IDBValidKey[] =>
    pipe(keys, Arr.filter(isOfVideos(purged)));
  const undo = yield* commitUndoably([
    ...videos.deletes(videoIds),
    ...verdicts.deletes(ofVideos(judged)),
    ...overrides.deletes(ofVideos(placed)),
  ]);
  yield* projectWhileLocked();
  return undo;
}, inWriteLock);
