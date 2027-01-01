import { evaluateView, indexVerdicts, planJudgment, searchableVideo } from "@nicovault/core";
import type { VaultSnapshot, ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Function as Fn, pipe } from "effect";

export type Snapshot = typeof VaultSnapshot.Type;

export type View = typeof ViewDefinition.Type;

export type Evaluated = ReturnType<typeof evaluateView>;

const searchables = Fn.memoize((videos: Snapshot["videos"]) =>
  pipe(videos, Arr.map(searchableVideo)),
);

const verdictIndex = Fn.memoize(indexVerdicts);

/** @hime5 extension.derive.evaluations */
const evaluations = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    evaluateView({
      view,
      videos: searchables(snapshot.videos),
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
