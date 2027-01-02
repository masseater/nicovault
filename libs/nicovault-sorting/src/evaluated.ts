import type { VaultSnapshot, ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Option, pipe } from "effect";

import { searchableVideo } from "./evaluate-expr.ts";
import { bucketed, indexVerdicts, verdictOf } from "./evaluate-view.ts";
import { isManual } from "./view-rules.ts";

type Snapshot = typeof VaultSnapshot.Type;

type View = typeof ViewDefinition.Type;

export type Evaluated = ReturnType<typeof bucketed>;

/** @hime5 sorting.evaluated.searchables */
const searchables = Fn.memoize((videos: Snapshot["videos"]) =>
  pipe(videos, Arr.map(searchableVideo)),
);

/** @hime5 sorting.evaluated.verdict-index */
const verdictIndex = Fn.memoize(indexVerdicts);

export const isJudged = (
  { verdicts }: Snapshot,
  judged: Readonly<{ videoId: string; predicateHash: string }>,
): boolean => pipe(verdictOf(verdictIndex(verdicts), judged), Option.isSome);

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

/** @hime5 sorting.evaluated.evaluations */
const evaluations = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    bucketed({
      view,
      videos: candidates(snapshot, view),
      verdicts: verdictIndex(snapshot.verdicts),
      overrides: snapshot.overrides,
    }),
  ),
);

export const evaluateView = (snapshot: Snapshot, view: View): Evaluated =>
  evaluations(snapshot)(view);
