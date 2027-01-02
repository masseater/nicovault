import {
  EXCLUDED,
  GRAY_ZONE,
  MATCHED,
  PENDING,
  REJECTED,
  PlacingDecision,
} from "@nicovault/schema";
import type {
  DecisionAnswer,
  OverrideRecord,
  SemanticBinding,
  VerdictRecord,
  VideoRecord,
  ViewBucket,
  ViewDefinition,
} from "@nicovault/schema";
import { Array as Arr, Match, Number as Num, Option, Order, pipe } from "effect";

import { matcherOf } from "./evaluate-expr.ts";
import type { Searchable } from "./evaluate-expr.ts";

/** @hime5 sorting.evaluate-view.certain */
const CERTAIN = 1;

/** @hime5 sorting.evaluate-view.fit */
type Fit = "accepted" | "gray" | "refused";

type Bucket = typeof ViewBucket.Type;

/** @hime5 sorting.evaluate-view.found-answer */
type FoundAnswer = Readonly<{ predicateHash: string; answer: typeof DecisionAnswer.Type }>;

/** @hime5 sorting.evaluate-view.view-entry */
export type ViewEntry = Readonly<{
  video: typeof VideoRecord.Type;
  pinned: boolean;
  registeredAt: number;
  answers: readonly FoundAnswer[];
}>;

type VerdictIndex = ReadonlyMap<string, typeof DecisionAnswer.Type>;

const keyOf = (videoId: string, predicateHash: string): string => `${videoId} ${predicateHash}`;

export const indexVerdicts = (verdicts: readonly (typeof VerdictRecord.Type)[]): VerdictIndex =>
  new Map(
    pipe(
      verdicts,
      Arr.map(
        ({ answer, predicateHash, videoId }) => [keyOf(videoId, predicateHash), answer] as const,
      ),
    ),
  );

export const verdictOf = (
  verdicts: VerdictIndex,
  { predicateHash, videoId }: Pick<typeof VerdictRecord.Type, "videoId" | "predicateHash">,
): Option.Option<typeof DecisionAnswer.Type> =>
  Option.fromUndefinedOr(verdicts.get(keyOf(videoId, predicateHash)));

const gradeOf = ({ enough, fits }: Readonly<{ fits: boolean; enough: boolean }>): Fit => {
  if (!fits) {
    return "refused";
  }
  if (enough) {
    return "accepted";
  }
  return "gray";
};

const fitOf = (binding: typeof SemanticBinding.Type, answer: typeof DecisionAnswer.Type): Fit => {
  if (binding.kind === "noul" && answer.type === "noul") {
    return gradeOf({
      fits: answer.noul >= Math.min(binding.grayLow, binding.minProb),
      enough: answer.noul >= binding.minProb,
    });
  }
  if (binding.kind === "choice" && answer.type === "choice") {
    return gradeOf({
      fits: binding.acceptedChoices.includes(answer.choice),
      enough: answer.confidence >= binding.minConfidence,
    });
  }
  if (binding.kind === "score" && answer.type === "score") {
    return gradeOf({
      fits: Num.between({ minimum: binding.minScore, maximum: binding.maxScore })(answer.score),
      enough: answer.confidence >= binding.minConfidence,
    });
  }
  return "refused";
};

const certaintyOf = ({ answer }: FoundAnswer): number => {
  if (answer.type === "noul") {
    return answer.noul;
  }
  return answer.confidence;
};

const weakest = ({ answers }: ViewEntry): number =>
  pipe(
    answers,
    Arr.map(certaintyOf),
    Arr.match({ onEmpty: () => CERTAIN, onNonEmpty: Arr.min(Order.Number) }),
  );

const descending = (valueOf: (entry: ViewEntry) => number): Order.Order<ViewEntry> =>
  Order.mapInput(Order.flip(Order.Number), valueOf);

const bySavedAt: Order.Order<ViewEntry> = Order.mapInput(
  Order.Number,
  ({ video }: ViewEntry) => video.savedAt,
);

const placedBy = (arrangement: readonly string[]): Order.Order<ViewEntry> => {
  const places = new Map(
    pipe(
      arrangement,
      Arr.map((videoId, place) => [videoId, place] as const),
    ),
  );
  return pipe(
    Order.mapInput(
      Order.Number,
      ({ video }: ViewEntry) => places.get(video.videoId) ?? arrangement.length,
    ),
    Order.combine(bySavedAt),
  );
};

const orderOf = ({
  arrangement = [],
  sortKey,
}: typeof ViewDefinition.Type): Order.Order<ViewEntry> =>
  Match.value(sortKey).pipe(
    Match.when("savedAtDesc", () => descending(({ video }) => video.savedAt)),
    Match.when("registeredAtDesc", () => descending(({ registeredAt }) => registeredAt)),
    Match.when("probabilityDesc", () => descending(weakest)),
    Match.when("viewCountDesc", () => descending(({ video }) => video.counts.view)),
    Match.when("durationAsc", () =>
      Order.mapInput(Order.Number, ({ video }: ViewEntry) => video.durationSec),
    ),
    Match.when("arranged", () => placedBy(arrangement)),
    Match.exhaustive,
  );

const semanticBucket = (
  semantic: readonly (typeof SemanticBinding.Type)[],
  answers: readonly FoundAnswer[],
): Bucket => {
  if (answers.length < semantic.length) {
    return PENDING;
  }
  const fits = pipe(
    semantic,
    Arr.zipWith(answers, (binding, { answer }) => fitOf(binding, answer)),
  );
  if (
    pipe(
      fits,
      Arr.every((fit) => fit === "accepted"),
    )
  ) {
    return MATCHED;
  }
  if (fits.includes("gray")) {
    return GRAY_ZONE;
  }
  return REJECTED;
};

const answersTo = ({
  verdicts,
  videoId,
  view,
}: Readonly<{
  view: typeof ViewDefinition.Type;
  verdicts: VerdictIndex;
  videoId: string;
}>): readonly FoundAnswer[] =>
  pipe(
    view.semantic,
    Arr.map(({ predicateHash }) =>
      pipe(
        verdictOf(verdicts, { videoId, predicateHash }),
        Option.map((answer) => ({ predicateHash, answer })),
      ),
    ),
    Arr.getSomes,
  );

/** @hime5 sorting.evaluate-view.view-source */
type ViewSource = Readonly<{
  view: typeof ViewDefinition.Type;
  videos: readonly Searchable[];
  verdicts: VerdictIndex;
  overrides: readonly (typeof OverrideRecord.Type)[];
}>;

/** @hime5 sorting.evaluate-view.sorted-entry */
type SortedEntry = Readonly<{ bucket: Bucket; entry: ViewEntry }>;

const sortedEntries = ({
  overrides,
  verdicts,
  videos,
  view,
}: ViewSource): readonly SortedEntry[] => {
  const decisions = new Map(
    pipe(
      overrides,
      Arr.filter(({ viewId }) => viewId === view.viewId),
      Arr.map(({ decision, videoId }) => [videoId, decision] as const),
    ),
  );
  const matches = matcherOf(view.deterministic);
  const bucketOf = (searchable: Searchable, answers: readonly FoundAnswer[]): Bucket => {
    const decision = decisions.get(searchable.video.videoId);
    if (decision === PlacingDecision.enums.pin) {
      return MATCHED;
    }
    if (decision === PlacingDecision.enums.exclude || !matches(searchable)) {
      return EXCLUDED;
    }
    return semanticBucket(view.semantic, answers);
  };
  return pipe(
    videos,
    Arr.map((searchable) => {
      const { dates, video } = searchable;
      const answers = answersTo({ view, verdicts, videoId: video.videoId });
      const pinned = decisions.get(video.videoId) === PlacingDecision.enums.pin;
      return {
        bucket: bucketOf(searchable, answers),
        entry: { video, pinned, registeredAt: dates.registeredAt, answers },
      };
    }),
  );
};

export const bucketed = (source: ViewSource): Readonly<Record<Bucket, readonly ViewEntry[]>> => {
  const entries = sortedEntries(source);
  const order = orderOf(source.view);
  const entriesIn = (wanted: Bucket): readonly ViewEntry[] =>
    pipe(
      entries,
      Arr.filter(({ bucket }) => bucket === wanted),
      Arr.map(({ entry }) => entry),
      Arr.sortWith((entry) => entry, order),
    );
  return {
    matched: entriesIn(MATCHED),
    grayZone: entriesIn(GRAY_ZONE),
    pending: entriesIn(PENDING),
    excluded: entriesIn(EXCLUDED),
    rejected: entriesIn(REJECTED),
  };
};
