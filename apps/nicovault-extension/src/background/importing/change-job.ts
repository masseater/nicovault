import { Array as Arr, Effect, Option, Schema, pipe } from "effect";

import { ImportRequest, storedJob } from "#/importing/index.ts";
import type { ImportJob } from "#/importing/index.ts";
import { SourceList } from "#/niconico/index.ts";

type Job = typeof ImportJob.Type;

/** @hime5 extension.change-job.blank */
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

/** @hime5 extension.change-job.is-same-source */
const isSameSource = Schema.toEquivalence(SourceList);

const startedFrom = (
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

export const changeJob = Effect.fn(function* changeJob(change: (job: Job) => Job) {
  const known = yield* storedJob.read;
  yield* pipe(
    known,
    Option.map(change),
    Option.match({ onNone: () => Effect.void, onSome: storedJob.write }),
  );
});

const begin = Effect.fn(function* begin(wanted: typeof ImportRequest.cases.StartImport.Type) {
  const known = yield* storedJob.read;
  yield* storedJob.write(startedFrom(known, wanted));
});

export const followRequest = Effect.fn(function* followRequest(request: typeof ImportRequest.Type) {
  yield* ImportRequest.match(request, {
    StartImport: begin,
    PauseImport: () => changeJob((job) => ({ ...job, status: "paused" })),
    ResumeImport: () => changeJob((job) => ({ ...job, status: "running" })),
    DismissImport: () => storedJob.remove,
  });
});
