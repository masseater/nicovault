import { Array as Arr, Effect, pipe } from "effect";

import { OVERRIDES, VERDICTS, VIDEOS, VaultDb, commitUndoably, deletes } from "#/vault-db/index.ts";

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
  const database = yield* VaultDb;
  const purged: ReadonlySet<IDBValidKey> = new Set(videoIds);
  const verdicts = yield* database.keys(VERDICTS.store);
  const overrides = yield* database.keys(OVERRIDES.store);
  const ofVideos = (keys: readonly IDBValidKey[]): readonly IDBValidKey[] =>
    pipe(keys, Arr.filter(isOfVideos(purged)));
  const undo = yield* commitUndoably([
    ...deletes(VIDEOS, videoIds),
    ...deletes(VERDICTS, ofVideos(verdicts)),
    ...deletes(OVERRIDES, ofVideos(overrides)),
  ]);
  yield* projectWhileLocked();
  return undo;
}, inWriteLock);
