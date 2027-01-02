import { Effect, Stream } from "effect";

import { watchPlays } from "#/vault/plays.ts";
import { VaultDb } from "#/vault/vault-db/index.ts";

/** @hime5 storage.watch-changes.opening */
const OPENING = 1;

/** @hime5 storage.watch-changes.watch-changes */
export const watchChanges = Effect.gen(function* watchChanges() {
  const { mutations } = yield* VaultDb;
  const plays = yield* watchPlays;
  const played = plays.pipe(Stream.drop(OPENING), Stream.as("plays"));
  return mutations.pipe(Stream.drop(OPENING), Stream.as("rows"), Stream.merge(played));
});
