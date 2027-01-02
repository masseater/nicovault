import { evaluateView, indexVerdicts, searchableVideo, verdictOf } from "@nicovault/sorting";
import { Array as Arr, Function as Fn, Option, pipe } from "effect";

import { isManual } from "./views.ts";
import type { Snapshot, View } from "./views.ts";

export type Evaluated = ReturnType<typeof evaluateView>;

export type ViewEntry = Evaluated["matched"][number];

/** @hime5 extension.evaluated.searchables */
const searchables = Fn.memoize((videos: Snapshot["videos"]) =>
  pipe(videos, Arr.map(searchableVideo)),
);

/** @hime5 extension.evaluated.verdict-index */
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

/** @hime5 extension.evaluated.evaluations */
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
