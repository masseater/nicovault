import { Array as Arr, Option, Schema, pipe } from "effect";

import { SourceList } from "#/niconico/index.ts";

/** @hime5 extension.import-job.import-job */
export const ImportJob = Schema.Struct({
  status: Schema.Literals(["running", "waiting", "paused", "finished"]),
  sources: Schema.Array(SourceList),
  sourceTotal: Schema.Int,
  wantsDetails: Schema.Boolean,
  taken: Schema.Int,
  reading: Schema.Int,
  detailTotal: Schema.Int,
  detailsLeft: Schema.Int,
  secondsLeft: Schema.Int,
  unread: Schema.Int,
  troubles: Schema.Array(Schema.String),
});

/** @hime5 extension.import-job.import-request */
export const ImportRequest = Schema.TaggedUnion({
  StartImport: { sources: Schema.Array(SourceList), wantsDetails: Schema.Boolean },
  PauseImport: {},
  ResumeImport: {},
  DismissImport: {},
});

export type Job = typeof ImportJob.Type;

/** @hime5 extension.import-job.blank */
const BLANK: Job = {
  status: "running",
  sources: [],
  sourceTotal: 0,
  wantsDetails: false,
  taken: 0,
  reading: 0,
  detailTotal: 0,
  detailsLeft: 0,
  secondsLeft: 0,
  unread: 0,
  troubles: [],
};

export const isGoingOn = ({ status }: Job): boolean => status === "running" || status === "waiting";

/** @hime5 extension.import-job.likes-view */
export const LIKES_VIEW = { viewId: "likes", name: "いいねした動画" };

export const nameOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => LIKES_VIEW.name,
    WatchLater: () => "あとで見る",
    Mylist: ({ name }) => name,
  });

/** @hime5 extension.import-job.mylist-prefix */
export const MYLIST_PREFIX = "mylist-";

export const viewIdOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => LIKES_VIEW.viewId,
    WatchLater: () => "watch-later",
    Mylist: ({ id }) => `${MYLIST_PREFIX}${String(id)}`,
  });

const isSameSource = Schema.toEquivalence(SourceList);

export const startedFrom = (
  known: Option.Option<Job>,
  { sources, wantsDetails }: typeof ImportRequest.cases.StartImport.Type,
): Job => {
  const unfinished = pipe(
    known,
    Option.filter(({ status }) => status !== "finished"),
    Option.getOrElse(() => BLANK),
  );
  const waiting = pipe(unfinished.sources, Arr.unionWith(sources, isSameSource));
  const added = waiting.length - unfinished.sources.length;
  return {
    ...unfinished,
    status: "running",
    sources: waiting,
    sourceTotal: unfinished.sourceTotal + added,
    wantsDetails: unfinished.wantsDetails || wantsDetails,
  };
};
