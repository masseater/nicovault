import { ExtensionArea, areaValuesOf } from "@nicovault/storage";
import { Effect, Option, Schema, Stream, pipe } from "effect";

import { ImportJob } from "./import-job.ts";
import type { Job } from "./import-job.ts";

/** @hime5 extension.job-store.key */
const KEY = "importJob";

const decoded = Schema.decodeUnknownOption(ImportJob);

const encoded = Schema.encodeEffect(ImportJob);

/** @hime5 extension.job-store.read-job */
export const readJob = ExtensionArea.pipe(
  Effect.flatMap((area) => area.read(KEY)),
  Effect.map((stored) => decoded(stored)),
);

export const writeJob = Effect.fn(function* writeJob(job: Job) {
  const area = yield* ExtensionArea;
  const value = yield* encoded(job);
  yield* area.write(KEY, value);
});

/** @hime5 extension.job-store.remove-job */
export const removeJob = ExtensionArea.pipe(Effect.flatMap((area) => area.remove(KEY)));

export const changeJob = Effect.fn(function* changeJob(change: (job: Job) => Job) {
  const known = yield* readJob;
  yield* pipe(
    known,
    Option.map(change),
    Option.match({ onNone: () => Effect.void, onSome: writeJob }),
  );
});

export const jobsOf = (
  area: ExtensionArea["Service"],
): Stream.Stream<Option.Option<Job>, Effect.Error<ReturnType<typeof area.read>>> =>
  pipe(
    areaValuesOf(area, KEY),
    Stream.map((stored) => decoded(stored)),
  );
