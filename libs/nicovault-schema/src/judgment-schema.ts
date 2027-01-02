import { Schema } from "effect";

import { NonNegativeInt, Sha256Hex, UnitProbability, VideoId } from "./scalar-schema.ts";

/** @hime5 core.judgment-schema.longest-instruction */
const LONGEST_INSTRUCTION = 1000;

/** @hime5 core.judgment-schema.fewest-criteria */
const FEWEST_CRITERIA = 2;

/** @hime5 core.judgment-schema.most-choices */
const MOST_CHOICES = 16;

/** @hime5 core.judgment-schema.most-levels */
const MOST_LEVELS = 10;

/** @hime5 core.judgment-schema.longest-label */
const LONGEST_LABEL = 120;

/** @hime5 core.judgment-schema.decision-model-id */
export const DecisionModelId = Schema.Enum({
  clefFlash: "clef-flash",
  clef2: "clef-2",
  clef: "clef",
  jev: "jev-1.14.0",
});

/** @hime5 core.judgment-schema.instruction-text */
const InstructionText = Schema.NonEmptyString.check(Schema.isMaxLength(LONGEST_INSTRUCTION));

/** @hime5 core.judgment-schema.choice-criteria */
const ChoiceCriteria = Schema.Record(Schema.NonEmptyString, InstructionText).check(
  Schema.isMinProperties(FEWEST_CRITERIA),
  Schema.isMaxProperties(MOST_CHOICES),
);

/** @hime5 core.judgment-schema.score-criteria */
const ScoreCriteria = Schema.Array(InstructionText).check(
  Schema.isMinLength(FEWEST_CRITERIA),
  Schema.isMaxLength(MOST_LEVELS),
);

/** @hime5 core.judgment-schema.decision-question */
export const DecisionQuestion = Schema.Union([
  Schema.Struct({ type: Schema.Literal("noul"), instructions: InstructionText }),
  Schema.Struct({
    type: Schema.Literal("choice"),
    instructions: InstructionText,
    criteria: ChoiceCriteria,
  }),
  Schema.Struct({
    type: Schema.Literal("score"),
    instructions: InstructionText,
    criteria: ScoreCriteria,
  }),
]);

/** @hime5 core.judgment-schema.predicate-spec */
export const PredicateSpec = Schema.Struct({
  predicateHash: Sha256Hex,
  label: Schema.NonEmptyString.check(Schema.isMaxLength(LONGEST_LABEL)),
  modelId: DecisionModelId,
  question: DecisionQuestion,
  createdAt: NonNegativeInt,
});

/** @hime5 core.judgment-schema.decision-answer */
export const DecisionAnswer = Schema.Union([
  Schema.Struct({ type: Schema.Literal("noul"), noul: UnitProbability }),
  Schema.Struct({
    type: Schema.Literal("choice"),
    choice: Schema.NonEmptyString,
    probabilities: Schema.Record(Schema.String, UnitProbability),
    confidence: UnitProbability,
  }),
  Schema.Struct({
    type: Schema.Literal("score"),
    score: Schema.Finite,
    probabilities: Schema.Array(UnitProbability),
    confidence: UnitProbability,
  }),
]);

/** @hime5 core.judgment-schema.verdict-record */
export const VerdictRecord = Schema.Struct({
  videoId: VideoId,
  predicateHash: Sha256Hex,
  modelId: DecisionModelId,
  evaluatedAt: NonNegativeInt,
  answer: DecisionAnswer,
});

/** @hime5 core.judgment-schema.placing-decision */
export const PlacingDecision = Schema.Enum({ pin: "pin", exclude: "exclude", none: "none" });

/** @hime5 core.judgment-schema.override-record */
export const OverrideRecord = Schema.Struct({
  viewId: Schema.NonEmptyString,
  videoId: VideoId,
  decision: Schema.Literals([PlacingDecision.enums.pin, PlacingDecision.enums.exclude]),
  updatedAt: NonNegativeInt,
});

/** @hime5 core.judgment-schema.decision-state */
const DecisionState = Schema.Struct({
  title: Schema.String,
  tags: Schema.Array(Schema.String),
  owner: Schema.NullOr(Schema.String),
  series: Schema.NullOr(Schema.String),
  description: Schema.String,
});

/** @hime5 core.judgment-schema.bundled-decision-task */
export const BundledDecisionTask = Schema.Struct({
  videoId: VideoId,
  modelId: DecisionModelId,
  state: DecisionState,
  questions: Schema.Record(Schema.String, DecisionQuestion),
  hashes: Schema.Record(Schema.String, Sha256Hex),
  estimatedInputTokens: NonNegativeInt,
});

/** @hime5 core.judgment-schema.approval-mode */
export const ApprovalMode = Schema.Literals(["sample_5", "all_pending"]);

export const [SAMPLE_FIVE, ALL_PENDING] = ApprovalMode.literals;

/** @hime5 core.judgment-schema.approval-ticket */
export const ApprovalTicket = Schema.Struct({
  viewId: Schema.NonEmptyString,
  mode: ApprovalMode,
  approvedAt: NonNegativeInt,
  tasks: Schema.Array(BundledDecisionTask),
}).pipe(Schema.brand("ApprovalTicket"));
