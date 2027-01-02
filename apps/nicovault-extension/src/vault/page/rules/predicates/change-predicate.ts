import { DecisionQuestion, PredicateSpec } from "@nicovault/schema";
import { computePredicateHash } from "@nicovault/sorting";
import { Vault } from "@nicovault/storage";
import { Clock, Effect, Schema } from "effect";
import type { Digest } from "effect/crypto";
import { Command } from "effect/ui";

import { PredicateMessage } from "./predicate-message.ts";

/** @hime5 extension.save-predicate.predicate-change */
export const PredicateChange = Schema.TaggedUnion({
  Save: {
    label: PredicateSpec.fields.label,
    modelId: PredicateSpec.fields.modelId,
    question: DecisionQuestion,
  },
  Remove: { predicateHash: Schema.String },
});

/** @stability experimental */
export class ChangePredicate extends Command.Service<ChangePredicate>()(
  "nicovault/ChangePredicate",
  { args: { change: PredicateChange }, success: PredicateMessage, mode: "queue" },
) {}

const saved = Effect.fn(function* saved({
  label,
  modelId,
  question,
}: typeof PredicateChange.cases.Save.Type) {
  const { judgments } = yield* Vault;
  const predicateHash = yield* computePredicateHash({ modelId, question });
  const createdAt = yield* Clock.currentTimeMillis;
  const spec = { predicateHash, label, modelId, question, createdAt };
  yield* judgments.savePredicate(spec);
  return PredicateMessage.Saved({ spec });
});

const removed = Effect.fn(function* removed(predicateHash: string) {
  const { judgments } = yield* Vault;
  yield* judgments.removePredicate(predicateHash);
  return PredicateMessage.Removed();
});

/**
 * @hime5 extension.save-predicate.change-predicate-layer
 * @stability experimental
 */
export const changePredicateLayer = ChangePredicate.toLayer(
  Effect.context<Vault | Digest.Digest>().pipe(
    Effect.map(
      (context) =>
        ({ change }): Effect.Effect<typeof PredicateMessage.Type> =>
          PredicateChange.match(change, {
            Save: (wanted) =>
              saved(wanted).pipe(Effect.orElseSucceed(() => PredicateMessage.Failed())),
            Remove: ({ predicateHash }) =>
              removed(predicateHash).pipe(Effect.orElseSucceed(() => PredicateMessage.Failed())),
          }).pipe(Effect.provideContext(context)),
    ),
  ),
);
