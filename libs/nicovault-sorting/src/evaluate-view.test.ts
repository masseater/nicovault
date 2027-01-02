import type {
  DecisionAnswer,
  DeterministicExpr,
  OverrideRecord,
  SemanticBinding,
  VerdictRecord,
} from "@nicovault/schema";
import { Array as Arr, Option, Order, Record, pipe } from "effect";
import {
  assert,
  constantFrom,
  double,
  nat,
  option,
  property,
  record,
  uniqueArray,
} from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { hashOf, noulBinding, sampleVideo, sampleView, verdictsOf } from "#/samples/index.ts";

import { searchableVideo } from "./evaluate-expr.ts";
import { bucketed, indexVerdicts } from "./evaluate-view.ts";

/** @hime5 sorting.evaluate-view-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 sorting.evaluate-view-test.never */
const NEVER: typeof DeterministicExpr.Type = { _tag: "Any", items: [] };

/** @hime5 sorting.evaluate-view-test.long */
const LONG_SEC = 300;

/** @hime5 sorting.evaluate-view-test.bgm */
const BGM = hashOf("a");

/** @hime5 sorting.evaluate-view-test.one-video */
const ONE_VIDEO: Parameters<typeof bucketed>[0] = {
  view: sampleView(),
  videos: [searchableVideo(sampleVideo())],
  verdicts: new Map(),
  overrides: [],
};

const bucketsOf = (source: Partial<Parameters<typeof bucketed>[0]>): readonly string[] =>
  pipe(
    bucketed({ ...ONE_VIDEO, ...source }),
    Record.filter((entries) => Arr.isReadonlyArrayNonEmpty(entries)),
    Record.keys,
  );

const overridden = (
  decision: (typeof OverrideRecord.Type)["decision"],
  viewId = "view",
): readonly (typeof OverrideRecord.Type)[] => [{ viewId, videoId: "sm9", decision, updatedAt: 0 }];

const judged = (
  binding: typeof SemanticBinding.Type,
  answer: typeof DecisionAnswer.Type,
): readonly string[] =>
  bucketsOf({
    view: sampleView({ semantic: [binding] }),
    verdicts: indexVerdicts(verdictsOf("sm9", { [binding.predicateHash]: answer })),
  });

describe("the steps before a judgment", () => {
  const unjudged = sampleView({ deterministic: NEVER, semantic: [noulBinding(BGM)] });

  it("excludes before it looks at anything else", () => {
    expect(bucketsOf({ overrides: overridden("exclude") })).toStrictEqual(["excluded"]);
  });

  it("matches a pinned video without judging it", () => {
    expect(bucketsOf({ view: unjudged, overrides: overridden("pin") })).toStrictEqual(["matched"]);
  });

  it("ignores the overrides of another view", () => {
    expect(bucketsOf({ overrides: overridden("exclude", "other") })).toStrictEqual(["matched"]);
  });

  it("never leaves a video that the filter refuses pending", () => {
    expect(bucketsOf({ view: unjudged })).toStrictEqual(["excluded"]);
  });

  it("leaves a video pending while one answer is missing", () => {
    const view = sampleView({ semantic: [noulBinding(BGM), noulBinding(hashOf("b"))] });
    const verdicts = indexVerdicts(verdictsOf("sm9", { [BGM]: { type: "noul", noul: 0 } }));

    expect(bucketsOf({ view, verdicts })).toStrictEqual(["pending"]);
  });
});

describe("the thresholds of a view", () => {
  it.each([
    { noul: 0.75, bucket: "matched" },
    { noul: 0.74, bucket: "grayZone" },
    { noul: 0.4, bucket: "grayZone" },
    { noul: 0.39, bucket: "rejected" },
  ])("puts a probability of $noul into $bucket", ({ bucket, noul }) => {
    expect(judged(noulBinding(BGM), { type: "noul", noul })).toStrictEqual([bucket]);
  });

  it.each([
    { choice: "bgm", confidence: 0.9, bucket: "matched" },
    { choice: "bgm", confidence: 0.1, bucket: "grayZone" },
    { choice: "talk", confidence: 0.9, bucket: "rejected" },
  ])("puts the choice $choice at $confidence into $bucket", ({ bucket, choice, confidence }) => {
    const buckets = judged(
      { kind: "choice", predicateHash: BGM, acceptedChoices: ["bgm"], minConfidence: 0.5 },
      { type: "choice", choice, confidence, probabilities: {} },
    );

    expect(buckets).toStrictEqual([bucket]);
  });

  it.each([
    { score: 3, confidence: 0.9, bucket: "matched" },
    { score: 3, confidence: 0.1, bucket: "grayZone" },
    { score: 1, confidence: 0.9, bucket: "rejected" },
  ])("puts the score $score at $confidence into $bucket", ({ bucket, confidence, score }) => {
    const buckets = judged(
      { kind: "score", predicateHash: BGM, minScore: 2, maxScore: 4, minConfidence: 0.5 },
      { type: "score", score, confidence, probabilities: [] },
    );

    expect(buckets).toStrictEqual([bucket]);
  });
});

/** @hime5 sorting.evaluate-view-test.pooled-video */
type PooledVideo = Readonly<{
  videoId: string;
  durationSec: number;
  noul: number | null;
  decision: (typeof OverrideRecord.Type)["decision"] | null;
}>;

const verdictsIn = ({ noul, videoId }: PooledVideo): readonly (typeof VerdictRecord.Type)[] =>
  Option.match(Option.fromNullOr(noul), {
    onNone: () => [],
    onSome: (found) => verdictsOf(videoId, { [BGM]: { type: "noul", noul: found } }),
  });

const overridesIn = ({ decision, videoId }: PooledVideo): readonly (typeof OverrideRecord.Type)[] =>
  pipe(
    Arr.fromNullishOr(decision),
    Arr.map((found) => ({ viewId: "view", videoId, decision: found, updatedAt: 0 })),
  );

const evaluated = (videos: readonly PooledVideo[]): ReturnType<typeof bucketed> =>
  bucketed({
    view: sampleView({
      deterministic: { _tag: "NumberRange", field: "durationSec", min: LONG_SEC, max: NOTHING },
      semantic: [noulBinding(BGM)],
    }),
    videos: pipe(
      videos,
      Arr.map(({ durationSec, videoId }) => sampleVideo({ videoId, durationSec })),
      Arr.map(searchableVideo),
    ),
    verdicts: pipe(videos, Arr.flatMap(verdictsIn), indexVerdicts),
    overrides: pipe(videos, Arr.flatMap(overridesIn)),
  });

const sortedIds = (videos: readonly Readonly<{ videoId: string }>[]): readonly string[] =>
  pipe(
    videos,
    Arr.map(({ videoId }) => videoId),
    Arr.sortWith((videoId) => videoId, Order.String),
  );

describe("a pool of any videos", () => {
  const probability = double({ min: 0, max: 1, noNaN: true });
  const decision = constantFrom("pin" as const, "exclude" as const);
  const pool = uniqueArray(
    record({
      videoId: nat().map((id) => `sm${String(id)}`),
      durationSec: nat({ max: 600 }),
      noul: option(probability),
      decision: option(decision),
    }),
    { selector: ({ videoId }) => videoId },
  );

  it("goes into exactly one bucket each, and what is pending passes the filter", () => {
    const placedOnce = property(pool, (videos) => {
      const buckets = evaluated(videos);
      const placed = pipe(
        Record.values(buckets),
        Arr.flatten,
        Arr.map(({ video }) => video),
      );
      const shortPending = pipe(
        buckets.pending,
        Arr.filter(({ video }) => video.durationSec < LONG_SEC),
      );

      expect(sortedIds(placed)).toStrictEqual(sortedIds(videos));
      expect(shortPending).toStrictEqual([]);
    });

    return expect(assert(placedOnce)).resolves.toBeUndefined();
  });
});

describe("the filter of a view", () => {
  it.each<Readonly<{ name: string; deterministic: typeof DeterministicExpr.Type }>>([
    {
      name: "a tag in any spelling",
      deterministic: { _tag: "Tag", mode: "exact", value: "VocaLoid", lockedOnly: false },
    },
    {
      name: "a locked tag by its start",
      deterministic: { _tag: "Tag", mode: "prefix", value: "陰陽", lockedOnly: true },
    },
    { name: "text", deterministic: { _tag: "Text", fields: ["title"], query: "煩悩" } },
    {
      name: "a count",
      deterministic: { _tag: "NumberRange", field: "view", min: 100, max: NOTHING },
    },
    {
      name: "a date",
      deterministic: {
        _tag: "DateRange",
        field: "registeredAt",
        fromEpochMs: 0,
        toEpochMs: NOTHING,
      },
    },
    { name: "an owner", deterministic: { _tag: "Owner", ownerIds: ["4"] } },
    { name: "no series", deterministic: { _tag: "HasSeries", expected: false } },
  ])("finds $name, and its opposite refuses it", ({ deterministic }) => {
    const opposite = sampleView({ deterministic: { _tag: "Not", item: deterministic } });

    expect(bucketsOf({ view: sampleView({ deterministic }) })).toStrictEqual(["matched"]);
    expect(bucketsOf({ view: opposite })).toStrictEqual(["excluded"]);
  });

  it("does not take an unlocked tag for a locked one", () => {
    const view = sampleView({
      deterministic: { _tag: "Tag", mode: "exact", value: "vocaloid", lockedOnly: true },
    });

    expect(bucketsOf({ view })).toStrictEqual(["excluded"]);
  });
});

describe("the order of a view", () => {
  const videos = pipe(
    [
      { videoId: "sm1", savedAt: 1 },
      { videoId: "sm2", savedAt: 2 },
      { videoId: "sm3", savedAt: 3 },
    ],
    Arr.map((changes) => searchableVideo(sampleVideo(changes))),
  );
  const orderIn = (source: Partial<Parameters<typeof bucketed>[0]>): readonly string[] => {
    const { matched } = bucketed({ ...ONE_VIDEO, videos, ...source });
    return pipe(
      matched,
      Arr.map(({ video }) => video.videoId),
    );
  };

  it("lists the newest first, also among the videos added by hand", () => {
    const pin = { viewId: "view", videoId: "sm1", decision: "pin", updatedAt: 0 } as const;

    expect(orderIn({ overrides: [pin] })).toStrictEqual(["sm3", "sm2", "sm1"]);
  });

  it("follows the order arranged by hand, and puts what came later at the end", () => {
    const view = sampleView({ sortKey: "arranged", arrangement: ["sm3", "sm9", "sm1"] });

    expect(orderIn({ view })).toStrictEqual(["sm3", "sm1", "sm2"]);
  });
});
