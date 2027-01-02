import type { PredicateSpec, VerdictRecord } from "@nicovault/schema";
import { Effect } from "effect";

import { PREDICATES, VERDICTS, VaultDb, commit, deletes, puts } from "#/vault-db/index.ts";

export const savePredicate = Effect.fn(function* savePredicate(
  predicate: typeof PredicateSpec.Type,
) {
  yield* commit(puts(PREDICATES, [predicate]));
});

export const removePredicate = Effect.fn(function* removePredicate(predicateHash: string) {
  const database = yield* VaultDb;
  const verdicts = yield* database.keysIn({
    store: VERDICTS.store,
    name: "by_predicateHash",
    key: predicateHash,
  });
  yield* commit([...deletes(PREDICATES, [predicateHash]), ...deletes(VERDICTS, verdicts)]);
});

export const saveVerdicts = Effect.fn(function* saveVerdicts(
  verdicts: readonly (typeof VerdictRecord.Type)[],
) {
  yield* commit(puts(VERDICTS, verdicts));
});
