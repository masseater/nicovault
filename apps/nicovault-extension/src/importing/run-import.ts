import { fillView, upsertVideos } from "@nicovault/storage";
import { Array as Arr, Effect, Ref, Stream, pipe } from "effect";

import { videosIn } from "#/niconico/index.ts";
import type { SourceList } from "#/niconico/index.ts";

import { ImportHeld } from "./import-held.ts";
import { nameOf, viewIdOf } from "./import-job.ts";
import type { Job } from "./import-job.ts";
import { writeJob } from "./job-store.ts";
import { readDetails } from "./read-details.ts";

/** @hime5 extension.run-import.nothing-read */
const NOTHING_READ = 0;

/** @hime5 extension.run-import.first */
const FIRST = 1;

type Source = typeof SourceList.Type;

const noteTo =
  (state: Ref.Ref<Job>) =>
  (change: (job: Job) => Job): ReturnType<typeof writeJob> =>
    Ref.updateAndGet(state, change).pipe(Effect.flatMap(writeJob));

const withTroubles =
  (source: Source, troubles: readonly string[]) =>
  (job: Job): Job => {
    const named = pipe(
      troubles,
      Arr.map((trouble) => `${nameOf(source)}: ${trouble}`),
    );
    return { ...job, troubles: pipe(job.troubles, Arr.union(named)) };
  };

const sourceRead = (job: Job): Job => ({
  ...job,
  sources: pipe(job.sources, Arr.drop(FIRST)),
  taken: job.taken + job.reading,
  reading: NOTHING_READ,
});

const readSource = Effect.fn(function* readSource(source: Source, note: ReturnType<typeof noteTo>) {
  yield* note((job) => ({ ...job, reading: NOTHING_READ }));
  yield* videosIn(source).pipe(
    Stream.catchIf(
      ({ isHeld }) => !isHeld,
      ({ message }) => Stream.make({ videos: [], troubles: [message] }),
    ),
    Stream.mapError(() => ImportHeld.make({})),
    Stream.runForEach(
      Effect.fn(function* took({ troubles, videos }) {
        yield* upsertVideos(videos);
        const videoIds = pipe(
          videos,
          Arr.map(({ videoId }) => videoId),
        );
        if (Arr.isReadonlyArrayNonEmpty(videoIds)) {
          yield* fillView({ viewId: viewIdOf(source), name: nameOf(source) }, videoIds);
        }
        yield* note((job) => ({
          ...withTroubles(source, troubles)(job),
          reading: job.reading + videos.length,
        }));
      }),
    ),
  );
  yield* note(sourceRead);
});

/** @stability unstable */
export const runImport = Effect.fn(function* runImport(job: Job) {
  const state = yield* Ref.make(job);
  const note = noteTo(state);
  yield* note((known) => ({ ...known, status: "running" }));
  yield* Effect.forEach(job.sources, (source) => readSource(source, note), {
    concurrency: 1,
    discard: true,
  });
  if (job.wantsDetails) {
    yield* readDetails(note);
  }
  yield* note((known) => ({ ...known, status: "finished" }));
});
