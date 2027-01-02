import { DecisionAnswer } from "@nicovault/schema";
import type { BundledDecisionTask } from "@nicovault/schema";
import { Array as Arr, Effect, Match, Order, Predicate, Record, Schema, pipe } from "effect";

/** @hime5 extension.read-answer.listed */
const Listed = Schema.Array(Schema.Finite);

/** @hime5 extension.read-answer.levels */
const Levels = Schema.Union([Listed, Schema.Record(Schema.String, Schema.Finite)]);

const isListed = Schema.is(Listed);

/** @hime5 extension.read-answer.raw-answer */
export const RawAnswer = Schema.Union([
  Schema.Finite,
  Schema.Struct({ noul: Schema.Finite }),
  Schema.Struct({
    choice: Schema.String,
    probabilities: Schema.Record(Schema.String, Schema.Finite),
    confidence: Schema.Finite,
  }),
  Schema.Struct({ score: Schema.Finite, probabilities: Levels, confidence: Schema.Finite }),
]);

const levelsOf = (levels: typeof Levels.Type): readonly number[] => {
  if (isListed(levels)) {
    return levels;
  }
  return pipe(
    levels,
    Record.toEntries,
    Arr.sortWith(([level]) => Number(level), Order.Number),
    Arr.map(([, probability]) => probability),
  );
};

const typed = (answer: typeof RawAnswer.Type): typeof DecisionAnswer.Encoded =>
  Match.value(answer).pipe(
    Match.withReturnType<typeof DecisionAnswer.Encoded>(),
    Match.when(Predicate.isNumber, (noul) => ({ type: "noul", noul })),
    Match.when({ noul: Predicate.isNumber }, ({ noul }) => ({ type: "noul", noul })),
    Match.when({ choice: Predicate.isString }, (choice) => ({ ...choice, type: "choice" })),
    Match.orElse(({ confidence, probabilities, score }) => ({
      type: "score",
      score,
      confidence,
      probabilities: levelsOf(probabilities),
    })),
  );

export const readAnswer = Effect.fn(function* readAnswer(
  question: (typeof BundledDecisionTask.Type)["questions"][string],
  answer: typeof RawAnswer.Type,
) {
  const read = yield* pipe(answer, typed, Schema.decodeEffect(DecisionAnswer));
  return yield* Effect.succeed(read).pipe(
    Effect.filterOrFail(({ type }) => type === question.type),
  );
});
