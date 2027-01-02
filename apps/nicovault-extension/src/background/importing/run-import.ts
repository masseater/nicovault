import { Vault } from "@nicovault/storage";
import { Array as Arr, Effect, Ref, Stream, pipe } from "effect";

import { listFor, storedJob } from "#/importing/index.ts";
import type { ImportJob } from "#/importing/index.ts";
import { Niconico } from "#/niconico/index.ts";
import type { SourceList } from "#/niconico/index.ts";

import { ImportHeld } from "./import-held.ts";
import { readDetails } from "./read-details.ts";

/** @hime5 extension.run-import.nothing-read */
const NOTHING_READ = 0;

/** @hime5 extension.run-import.finished-source */
const FINISHED_SOURCE = 1;

type Job = typeof ImportJob.Type;

type Source = typeof SourceList.Type;

const noteTo =
  (state: Ref.Ref<Job>) =>
  (change: (job: Job) => Job): ReturnType<typeof storedJob.write> =>
    Ref.updateAndGet(state, change).pipe(Effect.flatMap(storedJob.write));

const withTroubles =
  (source: Source, troubles: readonly string[]) =>
  (job: Job): Job => {
    const named = pipe(
      troubles,
      Arr.map((trouble) => `${listFor(source).name}: ${trouble}`),
    );
    return { ...job, troubles: pipe(job.troubles, Arr.union(named)) };
  };

const sourceRead = (job: Job): Job => ({
  ...job,
  sources: pipe(job.sources, Arr.drop(FINISHED_SOURCE)),
  taken: job.taken + job.reading,
  reading: NOTHING_READ,
});

const readSource = Effect.fn(function* readSource(source: Source, note: ReturnType<typeof noteTo>) {
  const niconico = yield* Niconico;
  const vault = yield* Vault;
  yield* note((job) => ({ ...job, reading: NOTHING_READ }));
  yield* niconico.videosIn(source).pipe(
    Stream.catchIf(
      ({ isHeld }) => !isHeld,
      ({ message }) => Stream.make({ videos: [], troubles: [message] }),
    ),
    Stream.mapError(() => ImportHeld.make({})),
    Stream.runForEach(
      Effect.fn(function* took({ troubles, videos }) {
        yield* vault.videos.save(videos);
        const videoIds = pipe(
          videos,
          Arr.map(({ videoId }) => videoId),
        );
        if (Arr.isReadonlyArrayNonEmpty(videoIds)) {
          yield* vault.lists.gather(listFor(source), videoIds);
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
