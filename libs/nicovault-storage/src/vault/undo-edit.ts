import { Array as Arr, Effect, String as Str, pipe } from "effect";

import { VaultDb } from "#/vault-db/index.ts";
import type { Change } from "#/vault-db/index.ts";

import { projectWhileLocked } from "./project-saved-ids.ts";
import { inWriteLock } from "./write-lock.ts";

/** @hime5 storage.undo-edit.undo-edit */
export const undoEdit = Effect.fn(function* undoEdit(undo: readonly Change[]) {
  const { commit } = yield* VaultDb;
  yield* commit(undo);
  yield* projectWhileLocked();
  return pipe(
    undo,
    Arr.filter(({ _tag, store }) => store === "videos" && _tag === "Put"),
    Arr.map(({ key }) => key),
    Arr.filter(Str.isString),
  );
}, inWriteLock);
