import { DecisionModelId, ViewSortKey } from "@nicovault/schema";
import type {
  DecisionAnswer,
  PredicateSpec,
  SemanticBinding,
  VerdictRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { Array as Arr, Record, String as Str, pipe } from "effect";

/** @hime5 sorting.sample-view-fixture.hash-length */
const HASH_LENGTH = 64;

export const hashOf = (text: string): string => pipe(text, Str.padStart(HASH_LENGTH, "0"));

export const sampleView = (
  changes: Partial<typeof ViewDefinition.Type> = {},
): typeof ViewDefinition.Type => ({
  viewId: "view",
  name: "作業用",
  order: 0,
  deterministic: { _tag: "All", items: [] },
  semantic: [],
  sortKey: ViewSortKey.enums.savedAtDesc,
  updatedAt: 0,
  ...changes,
});

export const noulBinding = (predicateHash: string): typeof SemanticBinding.Type => ({
  kind: "noul",
  predicateHash,
  minProb: 0.75,
  grayLow: 0.4,
});

export const samplePredicate = (
  changes: Partial<typeof PredicateSpec.Type> = {},
): typeof PredicateSpec.Type => ({
  predicateHash: hashOf("a"),
  label: "BGM",
  modelId: DecisionModelId.enums.clefFlash,
  question: { type: "noul", instructions: "Is this video good background music for work?" },
  createdAt: 0,
  ...changes,
});

export const verdictsOf = (
  videoId: string,
  answers: Readonly<Record<string, typeof DecisionAnswer.Type>>,
): readonly (typeof VerdictRecord.Type)[] =>
  pipe(
    answers,
    Record.toEntries,
    Arr.map(([predicateHash, answer]) => ({
      videoId,
      predicateHash,
      modelId: DecisionModelId.enums.clefFlash,
      evaluatedAt: 0,
      answer,
    })),
  );
