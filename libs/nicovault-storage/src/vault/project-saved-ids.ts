import { Array as Arr, Effect, String as Str, pipe } from "effect";

import { writeSavedIds } from "#/saved-ids/index.ts";
import { VIDEOS, VaultDb } from "#/vault-db/index.ts";

import { inWriteLock } from "./write-lock.ts";

export const projectWhileLocked = Effect.fn(function* projectWhileLocked() {
  const database = yield* VaultDb;
  const keys = yield* database.keys(VIDEOS.store);
  yield* pipe(keys, Arr.filter(Str.isString), writeSavedIds);
});

export const projectSavedIds = Effect.fn(function* projectSavedIds() {
  yield* projectWhileLocked();
}, inWriteLock);
