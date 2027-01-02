import type { PredicateSpec, VerdictRecord } from "@nicovault/schema";
import { Effect } from "effect";

import { VaultDb } from "#/vault/vault-db/index.ts";

export const savePredicate = Effect.fn(function* savePredicate(
  predicate: typeof PredicateSpec.Type,
) {
  const { commit, predicates } = yield* VaultDb;
  yield* commit(predicates.puts([predicate]));
});

export const removePredicate = Effect.fn(function* removePredicate(predicateHash: string) {
  const { commit, predicates, verdicts } = yield* VaultDb;
  const judged = yield* verdicts.keysBy("by_predicateHash", predicateHash);
  yield* commit([...predicates.deletes([predicateHash]), ...verdicts.deletes(judged)]);
});

export const saveVerdicts = Effect.fn(function* saveVerdicts(
  found: readonly (typeof VerdictRecord.Type)[],
) {
  const { commit, verdicts } = yield* VaultDb;
  yield* commit(verdicts.puts(found));
});
