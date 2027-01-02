import { ApprovalTicket, SAMPLE_FIVE } from "@nicovault/schema";
import type {
  ApprovalMode,
  BundledDecisionTask,
  PredicateSpec,
  ViewDefinition,
} from "@nicovault/schema";
import { Array as Arr, Number as Num, Option, Record, Schema, pipe } from "effect";

import { toDecisionState } from "./decision-state.ts";
import type { ViewEntry } from "./evaluate-view.ts";

/** @hime5 sorting.plan-judgment.questions-per-request */
const QUESTIONS_PER_REQUEST = 64;

/** @hime5 sorting.plan-judgment.question-tokens-per-request */
const QUESTION_TOKENS_PER_REQUEST = 16_000;

/** @hime5 sorting.plan-judgment.sample-videos */
const SAMPLE_VIDEOS = 5;

/** @hime5 sorting.plan-judgment.bytes-per-token */
const BYTES_PER_TOKEN = 3;

/** @hime5 sorting.plan-judgment.tokens-per-price */
const TOKENS_PER_PRICE = 1_000_000;

/** @hime5 sorting.plan-judgment.no-tokens */
const NO_TOKENS = 0;

/** @hime5 sorting.plan-judgment.input-prices */
const INPUT_PRICES: Readonly<Record<(typeof PredicateSpec.Type)["modelId"], number>> = {
  "clef-flash": 0.038,
  clef: 0.24,
  "clef-2": 0.24,
  "jev-1.14.0": 0.042,
};

/** @hime5 sorting.plan-judgment.open-chunk */
type OpenChunk = Readonly<{ chunk: number; questions: number; tokens: number }>;

/** @hime5 sorting.plan-judgment.first-chunk */
const FIRST_CHUNK: OpenChunk = { chunk: 0, questions: 0, tokens: 0 };

/** @hime5 sorting.plan-judgment.one-question */
const ONE_QUESTION = 1;

/** @hime5 sorting.plan-judgment.judgment-plan */
export type JudgmentPlan = Readonly<{
  viewId: string;
  videoCount: number;
  tasks: readonly (typeof BundledDecisionTask.Type)[];
  estimatedInputTokens: number;
  estimatedCostUsd: number;
}>;

/** @hime5 sorting.plan-judgment.json-text */
const JsonText = Schema.fromJsonString(Schema.Unknown);

const tokensOf = (value: unknown): number =>
  pipe(
    value,
    Schema.encodeOption(JsonText),
    Option.map((json) => Math.ceil(new TextEncoder().encode(json).byteLength / BYTES_PER_TOKEN)),
    Option.getOrElse(() => NO_TOKENS),
  );

const withQuestion = (
  { chunk, questions, tokens }: OpenChunk,
  { question }: typeof PredicateSpec.Type,
): OpenChunk => {
  const added = tokensOf(question);
  if (questions === QUESTIONS_PER_REQUEST || tokens + added > QUESTION_TOKENS_PER_REQUEST) {
    return { chunk: chunk + ONE_QUESTION, questions: ONE_QUESTION, tokens: added };
  }
  return { chunk, questions: questions + ONE_QUESTION, tokens: tokens + added };
};

const chunksOf = (
  predicates: readonly (typeof PredicateSpec.Type)[],
): readonly Arr.NonEmptyReadonlyArray<typeof PredicateSpec.Type>[] =>
  pipe(
    predicates,
    Arr.mapAccum(FIRST_CHUNK, (open, predicate) => {
      const next = withQuestion(open, predicate);
      return [next, { chunk: String(next.chunk), predicate }] as const;
    }),
    ([, numbered]) => numbered,
    Arr.groupBy(({ chunk }) => chunk),
    Record.values,
    Arr.map(Arr.map(({ predicate }) => predicate)),
  );

/** @hime5 sorting.plan-judgment.question-source */
type QuestionSource = Readonly<{
  view: typeof ViewDefinition.Type;
  predicates: ReadonlyMap<string, typeof PredicateSpec.Type>;
}>;

const openQuestions = (
  { answers }: ViewEntry,
  { predicates, view }: QuestionSource,
): readonly (typeof PredicateSpec.Type)[] => {
  const answered = pipe(
    answers,
    Arr.map(({ predicateHash }) => predicateHash),
  );
  return pipe(
    view.semantic,
    Arr.map(({ predicateHash }) => predicateHash),
    Arr.dedupe,
    Arr.difference(answered),
    Arr.flatMap((hash) => Arr.fromNullishOr(predicates.get(hash))),
  );
};

const taskOf = (
  { video }: ViewEntry,
  chunk: Arr.NonEmptyReadonlyArray<typeof PredicateSpec.Type>,
): typeof BundledDecisionTask.Type => {
  const state = toDecisionState(video);
  const predicates = pipe(
    chunk,
    Arr.map((predicate, index) => [`q${String(index)}`, predicate] as const),
    Record.fromEntries,
  );
  const questions = pipe(
    predicates,
    Record.map(({ question }) => question),
  );
  return {
    videoId: video.videoId,
    modelId: Arr.headNonEmpty(chunk).modelId,
    state,
    questions,
    hashes: pipe(
      predicates,
      Record.map(({ predicateHash }) => predicateHash),
    ),
    estimatedInputTokens: tokensOf({ state, questions }),
  };
};

const tasksOf = (
  entry: ViewEntry,
  source: QuestionSource,
): readonly (typeof BundledDecisionTask.Type)[] =>
  pipe(
    openQuestions(entry, source),
    Arr.groupBy(({ modelId }): string => modelId),
    Record.values,
    Arr.flatMap(chunksOf),
    Arr.map((chunk) => taskOf(entry, chunk)),
  );

const costOf = ({ estimatedInputTokens, modelId }: typeof BundledDecisionTask.Type): number =>
  (estimatedInputTokens * INPUT_PRICES[modelId]) / TOKENS_PER_PRICE;

export const planJudgment = ({
  pending,
  predicates,
  view,
}: Readonly<{
  view: typeof ViewDefinition.Type;
  pending: readonly ViewEntry[];
  predicates: readonly (typeof PredicateSpec.Type)[];
}>): JudgmentPlan => {
  const known = new Map(
    pipe(
      predicates,
      Arr.map((spec) => [spec.predicateHash, spec] as const),
    ),
  );
  const tasks = pipe(
    pending,
    Arr.flatMap((entry) => tasksOf(entry, { view, predicates: known })),
  );
  return {
    viewId: view.viewId,
    videoCount: pending.length,
    tasks,
    estimatedInputTokens: pipe(
      tasks,
      Arr.map((task) => task.estimatedInputTokens),
      Num.sumAll,
    ),
    estimatedCostUsd: pipe(tasks, Arr.map(costOf), Num.sumAll),
  };
};

export const approvedTasks = (
  tasks: readonly (typeof BundledDecisionTask.Type)[],
  mode: typeof ApprovalMode.Type,
): readonly (typeof BundledDecisionTask.Type)[] => {
  if (mode !== SAMPLE_FIVE) {
    return tasks;
  }
  const videos = pipe(
    tasks,
    Arr.map(({ videoId }) => videoId),
    Arr.dedupe,
    Arr.take(SAMPLE_VIDEOS),
  );
  return pipe(
    tasks,
    Arr.filter(({ videoId }) => videos.includes(videoId)),
  );
};

export const mintApprovalTicket = ({
  approvedAt,
  mode,
  plan: { tasks, viewId },
}: Readonly<{
  plan: Pick<JudgmentPlan, "viewId" | "tasks">;
  mode: typeof ApprovalMode.Type;
  approvedAt: number;
}>): typeof ApprovalTicket.Type =>
  ApprovalTicket.make({ viewId, mode, approvedAt, tasks: approvedTasks(tasks, mode) });
