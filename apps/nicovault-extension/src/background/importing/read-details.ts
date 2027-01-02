import type { VideoRecord } from "@nicovault/schema";
import { markGone, refreshVideos, videosLackingDetails } from "@nicovault/storage";
import { Clock, Duration, Effect, Ref, Stream, pipe } from "effect";

import type { Job } from "#/importing/index.ts";
import { fetchVideo, isHeld } from "#/niconico/index.ts";

import { ImportHeld } from "./import-held.ts";

/** @hime5 extension.read-details.at-once */
const AT_ONCE = 2;

/** @hime5 extension.read-details.pause */
const PAUSE = "250 millis";

/** @hime5 extension.read-details.batch */
const BATCH = 40;

/** @hime5 extension.read-details.one */
const ONE = 1;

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
  const found = yield* fetchVideo(videoId).pipe(
    Effect.map((video): Details => ({ ...NOTHING, videos: [video] })),
    Effect.catchTag("VideoGone", () => Effect.succeed<Details>({ ...NOTHING, gone: [videoId] })),
    Effect.catchIf(
      (error) => !isHeld(error),
      () => Effect.succeed<Details>({ ...NOTHING, unread: ONE }),
    ),
    Effect.mapError(() => ImportHeld.make({})),
  );
  yield* Effect.sleep(PAUSE);
  return found;
});

const keptFrom = Effect.fn(function* keptFrom(buffer: Ref.Ref<Details>) {
  const { gone, videos } = yield* Ref.getAndSet(buffer, NOTHING);
  yield* refreshVideos(videos);
  yield* markGone(gone);
});

const secondsFor = (left: number, done: number, elapsed: number): number =>
  Math.ceil(Duration.toSeconds(Duration.millis((elapsed / done) * left)));

const counted =
  (unread: number, { elapsed, total }: Readonly<{ elapsed: number; total: number }>) =>
  (job: Job): Job => {
    const detailsLeft = job.detailsLeft - ONE;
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
  const videoIds = yield* videosLackingDetails;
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
