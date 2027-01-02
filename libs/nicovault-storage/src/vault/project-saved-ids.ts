import { Array as Arr, Effect, Order, String as Str, pipe } from "effect";

import { storedIds } from "#/stored-ids.ts";
import { VaultDb } from "#/vault-db/index.ts";

import { inWriteLock } from "./write-lock.ts";

export const projectWhileLocked = Effect.fn(function* projectWhileLocked() {
  const { videos } = yield* VaultDb;
  const keys = yield* videos.keys;
  yield* pipe(
    keys,
    Arr.filter(Str.isString),
    Arr.sortWith((videoId) => videoId, Order.String),
    storedIds.write,
  );
});

export const projectSavedIds = Effect.fn(function* projectSavedIds() {
  yield* projectWhileLocked();
}, inWriteLock);
