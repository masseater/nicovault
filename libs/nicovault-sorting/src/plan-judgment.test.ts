import { Array as Arr, Record, String as Str, pipe } from "effect";
import { describe, expect, it } from "vite-plus/test";

import {
  hashOf,
  noulBinding,
  samplePredicate,
  sampleVideo,
  sampleView,
  verdictsOf,
} from "#/samples/index.ts";

import { searchableVideo } from "./evaluate-expr.ts";
import { evaluateView, indexVerdicts } from "./evaluate-view.ts";
import { mintApprovalTicket, planJudgment } from "./plan-judgment.ts";

/** @hime5 sorting.plan-judgment-test.clef-flash-context */
const CLEF_FLASH_CONTEXT = 24_576;

/** @hime5 sorting.plan-judgment-test.question-length */
const QUESTION_LENGTH = 1000;

/** @hime5 sorting.plan-judgment-test.longest-question */
const LONGEST_QUESTION = pipe("あ", Str.repeat(QUESTION_LENGTH));

/** @hime5 sorting.plan-judgment-test.more-than-one-request */
const MORE_THAN_ONE_REQUEST = 65;

/** @hime5 sorting.plan-judgment-test.long-questions */
const LONG_QUESTIONS = 40;

/** @hime5 sorting.plan-judgment-test.usd-per-token */
const USD_PER_TOKEN = 3.8e-8;

/** @hime5 sorting.plan-judgment-test.digits */
const DIGITS = 12;

/** @hime5 sorting.plan-judgment-test.source */
type Source = Readonly<{
  videos: number;
  questions: readonly NonNullable<Parameters<typeof samplePredicate>[0]>[];
  answered?: Parameters<typeof indexVerdicts>[0];
}>;

const planFor = ({ answered = [], questions, videos }: Source): ReturnType<typeof planJudgment> => {
  const predicates = pipe(
    questions,
    Arr.map((changes, index) =>
      samplePredicate({ predicateHash: hashOf(String(index)), ...changes }),
    ),
  );
  const view = sampleView({
    semantic: pipe(
      predicates,
      Arr.map(({ predicateHash }) => noulBinding(predicateHash)),
    ),
  });
  const pool = Arr.makeBy(videos, (index) =>
    searchableVideo(sampleVideo({ videoId: `sm${String(index)}` })),
  );
  const { pending } = evaluateView({
    view,
    videos: pool,
    verdicts: indexVerdicts(answered),
    overrides: [],
  });
  return planJudgment({ view, pending, predicates });
};

const sizesOf = ({ tasks }: ReturnType<typeof planFor>): readonly string[] =>
  pipe(
    tasks,
    Arr.map(({ modelId, questions }) => `${modelId} ${String(Record.size(questions))}`),
  );

describe(planJudgment, () => {
  it("bundles the open questions of a video into one request", () => {
    const answered = verdictsOf("sm0", { [hashOf("0")]: { type: "noul", noul: 1 } });
    const plan = planFor({ videos: 1, questions: [{}, {}, {}], answered });

    expect(plan).toMatchObject({
      videoCount: 1,
      tasks: [{ videoId: "sm0", hashes: { q0: hashOf("1"), q1: hashOf("2") } }],
    });
  });

  it("splits the questions by model and at 64 in one request", () => {
    const questions = [
      ...Arr.replicate({}, MORE_THAN_ONE_REQUEST),
      { modelId: "jev-1.14.0" as const },
    ];

    expect(sizesOf(planFor({ videos: 1, questions }))).toStrictEqual([
      "clef-flash 64",
      "clef-flash 1",
      "jev-1.14.0 1",
    ]);
  });

  it("splits long questions before they fill the context of the model", () => {
    const question = { type: "noul" as const, instructions: LONGEST_QUESTION };
    const { tasks } = planFor({
      videos: 1,
      questions: Arr.replicate({ question }, LONG_QUESTIONS),
    });
    const fits = pipe(
      tasks,
      Arr.every(({ estimatedInputTokens }) => estimatedInputTokens < CLEF_FLASH_CONTEXT),
    );

    expect(tasks).not.toHaveLength(Arr.length([question]));
    expect(fits).toBe(true);
  });

  it("adds up the tokens of each request and their price", () => {
    const one = planFor({ videos: 1, questions: [{}] });
    const two = planFor({ videos: 2, questions: [{}] });

    expect(two.estimatedInputTokens).toBe(one.estimatedInputTokens + one.estimatedInputTokens);
    expect(two.estimatedCostUsd / two.estimatedInputTokens).toBeCloseTo(USD_PER_TOKEN, DIGITS);
  });
});

describe(mintApprovalTicket, () => {
  it.each([
    { mode: "sample_5" as const, videos: 5 },
    { mode: "all_pending" as const, videos: 7 },
  ])("takes $videos of seven videos for $mode", ({ mode, videos }) => {
    const plan = planFor({ videos: 7, questions: [{}, { modelId: "clef" }] });
    const taken = pipe(
      mintApprovalTicket({ plan, mode, approvedAt: 0 }).tasks,
      Arr.map(({ videoId }) => videoId),
      Arr.dedupe,
    );

    expect(taken).toHaveLength(videos);
  });
});
