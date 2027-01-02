import { DecisionModelId, DecisionQuestion } from "@nicovault/schema";
import type { Option } from "effect";
import { Array as Arr, Record, Schema, String as Str, pipe } from "effect";

/** @hime5 extension.predicate-draft.criterion */
const Criterion = Schema.Struct({ name: Schema.String, text: Schema.String });

/** @hime5 extension.predicate-draft.predicate-draft */
export const PredicateDraft = Schema.Struct({
  label: Schema.String,
  modelId: DecisionModelId,
  kind: Schema.Literals(["noul", "choice", "score"]),
  instructions: Schema.String,
  criteria: Schema.Array(Criterion),
});

/** @hime5 extension.predicate-draft.blank-criterion */
export const BLANK_CRITERION: typeof Criterion.Type = { name: "", text: "" };

/** @hime5 extension.predicate-draft.blank-draft */
export const BLANK_DRAFT: typeof PredicateDraft.Type = {
  label: "",
  modelId: DecisionModelId.enums.clefFlash,
  kind: "noul",
  instructions: "",
  criteria: [BLANK_CRITERION, BLANK_CRITERION],
};

const decodeQuestion = Schema.decodeUnknownOption(DecisionQuestion);

const criteriaOf = ({ criteria, kind }: typeof PredicateDraft.Type): unknown => {
  const filled = pipe(
    criteria,
    Arr.map(({ name, text }) => ({ name: Str.trim(name), text: Str.trim(text) })),
    Arr.filter(({ text }) => Str.isNonEmpty(text)),
  );
  if (kind === "choice") {
    return pipe(
      filled,
      Arr.filter(({ name }) => Str.isNonEmpty(name)),
      Arr.map(({ name, text }) => [name, text] as const),
      Record.fromEntries,
    );
  }
  return pipe(
    filled,
    Arr.map(({ text }) => text),
  );
};

export const questionOf = (
  draft: typeof PredicateDraft.Type,
): Option.Option<typeof DecisionQuestion.Type> => {
  const instructions = Str.trim(draft.instructions);
  if (draft.kind === "noul") {
    return decodeQuestion({ type: draft.kind, instructions });
  }
  return decodeQuestion({ type: draft.kind, instructions, criteria: criteriaOf(draft) });
};
