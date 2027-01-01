import { evaluateView, indexVerdicts, planJudgment, searchableVideo } from "@nicovault/core";
import type { VaultSnapshot, ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Predicate, pipe } from "effect";

export type Snapshot = typeof VaultSnapshot.Type;

export type View = typeof ViewDefinition.Type;

export type Evaluated = ReturnType<typeof evaluateView>;

const searchables = Fn.memoize((videos: Snapshot["videos"]) =>
  pipe(videos, Arr.map(searchableVideo)),
);

const verdictIndex = Fn.memoize(indexVerdicts);

/** @hime5 extension.derive.all-videos-id */
export const ALL_VIDEOS_ID = "all";

export const isManual = ({ deterministic, semantic, viewId }: View): boolean =>
  viewId !== ALL_VIDEOS_ID &&
  Arr.isReadonlyArrayEmpty(semantic) &&
  (Predicate.isTagged(deterministic, "All") || Predicate.isTagged(deterministic, "Any")) &&
  Arr.isReadonlyArrayEmpty(deterministic.items);

const handPlaced = Fn.memoize(
  (overrides: Snapshot["overrides"]): ReadonlySet<string> =>
    new Set(
      pipe(
        overrides,
        Arr.filter(({ decision }) => decision === "pin"),
        Arr.map(({ videoId, viewId }) => `${viewId} ${videoId}`),
      ),
    ),
);

export const putInCount = (
  { overrides }: Snapshot,
  viewId: string,
  videoIds: readonly string[],
): number => {
  const placed = handPlaced(overrides);
  return pipe(
    videoIds,
    Arr.countBy((videoId) => placed.has(`${viewId} ${videoId}`)),
  );
};

const decidedIn = ({ overrides }: Snapshot, { viewId }: View): ReadonlySet<string> =>
  new Set(
    pipe(
      overrides,
      Arr.filter((known) => known.viewId === viewId),
      Arr.map(({ videoId }) => videoId),
    ),
  );

const candidates = (snapshot: Snapshot, view: View): ReturnType<typeof searchables> => {
  const videos = searchables(snapshot.videos);
  if (!isManual(view)) {
    return videos;
  }
  const decided = decidedIn(snapshot, view);
  return pipe(
    videos,
    Arr.filter(({ video }) => decided.has(video.videoId)),
  );
};

/** @hime5 extension.derive.evaluations */
const evaluations = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    evaluateView({
      view,
      videos: candidates(snapshot, view),
      verdicts: verdictIndex(snapshot.verdicts),
      overrides: snapshot.overrides,
    }),
  ),
);

export const evaluated = (snapshot: Snapshot, view: View): Evaluated => evaluations(snapshot)(view);

const plans = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    planJudgment({
      view,
      pending: evaluated(snapshot, view).pending,
      predicates: snapshot.predicates,
    }),
  ),
);

export type PlannedJudgment = ReturnType<typeof planJudgment>;

export const planned = (snapshot: Snapshot, view: View): PlannedJudgment => plans(snapshot)(view);

export const isJudged = (snapshot: Snapshot, videoId: string, predicateHash: string): boolean =>
  verdictIndex(snapshot.verdicts).has(`${videoId} ${predicateHash}`);

export type ViewEntry = Evaluated["matched"][number];
