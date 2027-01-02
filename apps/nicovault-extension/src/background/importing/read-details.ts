import type { VideoRecord } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { Clock, Duration, Effect, Ref, Stream, pipe } from "effect";

import type { ImportJob } from "#/importing/index.ts";
import { Niconico } from "#/niconico/index.ts";

import { ImportHeld } from "./import-held.ts";

type Job = typeof ImportJob.Type;

/** @hime5 extension.read-details.at-once */
const AT_ONCE = 2;

/** @hime5 extension.read-details.pause */
const PAUSE = "250 millis";

/** @hime5 extension.read-details.batch */
const BATCH = 40;

/** @hime5 extension.read-details.unread-video */
const UNREAD_VIDEO = 1;

/** @hime5 extension.read-details.read-video */
const READ_VIDEO = 1;

/** @hime5 extension.read-details.details */
type Details = Readonly<{
  videos: readonly (typeof VideoRecord.Type)[];
  gone: readonly string[];
  unread: number;
}>;

/** @hime5 extension.read-details.nothing */
const NOTHING: Details = { videos: [], gone: [], unread: 0 };

const joined = (known: Details, found: Details): Details => ({
  videos: [...known.videos, ...found.videos],
  gone: [...known.gone, ...found.gone],
  unread: known.unread + found.unread,
});

const detailsOf = Effect.fn(function* detailsOf(videoId: string) {
  const niconico = yield* Niconico;
  const found = yield* niconico.video(videoId).pipe(
    Effect.map((video): Details => ({ ...NOTHING, videos: [video] })),
    Effect.catchTag("VideoGone", () => Effect.succeed<Details>({ ...NOTHING, gone: [videoId] })),
    Effect.catchIf(
      ({ isHeld }) => !isHeld,
      () => Effect.succeed<Details>({ ...NOTHING, unread: UNREAD_VIDEO }),
    ),
    Effect.mapError(() => ImportHeld.make({})),
  );
  yield* Effect.sleep(PAUSE);
  return found;
});

const keptFrom = Effect.fn(function* keptFrom(buffer: Ref.Ref<Details>) {
  const { videos: saved } = yield* Vault;
  const { gone, videos } = yield* Ref.getAndSet(buffer, NOTHING);
  yield* saved.refresh(videos);
  yield* saved.markGone(gone);
});

const secondsFor = (left: number, done: number, elapsed: number): number =>
  Math.ceil(Duration.toSeconds(Duration.millis((elapsed / done) * left)));

const counted =
  (unread: number, { elapsed, total }: Readonly<{ elapsed: number; total: number }>) =>
  (job: Job): Job => {
    const detailsLeft = job.detailsLeft - READ_VIDEO;
    return {
      ...job,
      detailsLeft,
      unread: job.unread + unread,
      secondsLeft: secondsFor(detailsLeft, total - detailsLeft, elapsed),
    };
  };

/** @stability unstable */
export const readDetails = Effect.fn(function* readDetails<Failure, Needs>(
  note: (change: (job: Job) => Job) => Effect.Effect<void, Failure, Needs>,
) {
  const { videos: saved } = yield* Vault;
  const videoIds = yield* saved.lackingDetails;
  const total = videoIds.length;
  const startedAt = yield* Clock.currentTimeMillis;
  const buffer = yield* Ref.make(NOTHING);
  yield* note((job) => ({
    ...job,
    detailTotal: Math.max(job.detailTotal, total),
    detailsLeft: total,
    unread: NOTHING.unread,
  }));
  const keep = Effect.fn(function* keep(found: Details) {
    const now = yield* Clock.currentTimeMillis;
    yield* note(counted(found.unread, { elapsed: now - startedAt, total }));
    const { gone, videos } = yield* Ref.updateAndGet(buffer, (known) => joined(known, found));
    if (videos.length + gone.length >= BATCH) {
      yield* keptFrom(buffer);
    }
  });
  const rest = keptFrom(buffer).pipe(Effect.ignore({ log: "Warn" }));
  yield* pipe(
    Stream.fromIterable(videoIds),
    Stream.mapEffect(detailsOf, { concurrency: AT_ONCE }),
    Stream.runForEach(keep),
    Effect.ensuring(rest),
  );
});
