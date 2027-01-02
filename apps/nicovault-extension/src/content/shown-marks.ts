import { watchSavedIds } from "@nicovault/storage/saved-ids";
import { Array as Arr, Effect, Stream, Struct, SubscriptionRef, pipe } from "effect";

import { changeVideo, followChange, saveLiked } from "./change-video.ts";
import { newLikes } from "./new-likes.ts";
import type { Marks } from "./vault-button.ts";

/** @hime5 extension.shown-marks.failure-shown */
const FAILURE_SHOWN = "4 seconds";

/** @hime5 extension.shown-marks.unmarked */
const UNMARKED: ReadonlySet<string> = new Set();

const withId =
  (videoId: string) =>
  (ids: ReadonlySet<string>): ReadonlySet<string> =>
    new Set([...ids, videoId]);

const withoutId =
  (videoId: string) =>
  (ids: ReadonlySet<string>): ReadonlySet<string> =>
    new Set(
      pipe(
        [...ids],
        Arr.filter((known) => known !== videoId),
      ),
    );

/** @hime5 extension.shown-marks.shown */
export type Shown = SubscriptionRef.SubscriptionRef<Marks>;

const showFailure = Effect.fn(function* showFailure(shown: Shown, videoId: string) {
  yield* SubscriptionRef.update(shown, Struct.evolve({ failed: withId(videoId) }));
  yield* Effect.sleep(FAILURE_SHOWN);
  yield* SubscriptionRef.update(shown, Struct.evolve({ failed: withoutId(videoId) }));
});

const liked = Effect.fn(function* liked(shown: Shown, videoId: string) {
  const { saved } = yield* SubscriptionRef.get(shown);
  if (!saved.has(videoId)) {
    yield* saveLiked(videoId);
  }
}, Effect.exit);

/** @stability unstable */
export const toggled = Effect.fn(function* toggled(shown: Shown, videoId: string) {
  const { busy, saved } = yield* SubscriptionRef.get(shown);
  if (busy.has(videoId)) {
    return;
  }
  const wasSaved = saved.has(videoId);
  yield* SubscriptionRef.update(shown, Struct.evolve({ busy: withId(videoId) }));
  const isDone = yield* changeVideo(videoId, wasSaved);
  yield* SubscriptionRef.update(shown, Struct.evolve({ busy: withoutId(videoId) }));
  const next = [showFailure(shown, videoId), followChange(videoId, !wasSaved)] as const;
  yield* next[Number(isDone)] ?? Effect.void;
});

/** @hime5 extension.shown-marks.no-marks */
export const noMarks = SubscriptionRef.make<Marks>({
  saved: UNMARKED,
  busy: UNMARKED,
  failed: UNMARKED,
});

export const markSaved = Effect.fn(function* markSaved(shown: Shown) {
  const savedIds = yield* watchSavedIds;
  yield* savedIds.pipe(
    Stream.runForEach((saved) => SubscriptionRef.update(shown, Struct.assign({ saved }))),
  );
});

/** @stability unstable */
export const saveLikes = Effect.fn(function* saveLikes(shown: Shown) {
  yield* newLikes.pipe(Stream.runForEach((videoId) => liked(shown, videoId)));
});
