import { Effect, Equal, Option, Stream, pipe } from "effect";

import { askPlace, tellWorker } from "#/worker-protocol/index.ts";
import type { PlayingPlace } from "#/worker-protocol/index.ts";

import { begin, missing, over, started } from "./content-video.ts";
import { videoIn } from "./find-video.ts";
import { pageChanges } from "./page-changes.ts";
import { hidePlaying, showPlaying } from "./play-bar.ts";

type Place = typeof PlayingPlace.Type;

export const moveTo = (videoId: string): Effect.Effect<void> =>
  Effect.sync(() => {
    globalThis.location.assign(`/watch/${videoId}`);
  });

const goOn = Effect.fn(function* goOn({ next }: Place) {
  yield* Effect.raceFirst(over, missing);
  yield* pipe(
    next,
    Option.match({ onNone: () => Effect.void, onSome: ({ videoId }) => moveTo(videoId) }),
  );
});

const playAlong = Effect.fn(function* playAlong(videoId: string) {
  const place = yield* askPlace(videoId).pipe(
    Effect.tapError(Effect.logWarning),
    Effect.orElseSucceed((): Option.Option<Place> => Option.none()),
  );
  if (Option.isNone(place)) {
    hidePlaying(globalThis.document);
    return;
  }
  showPlaying(globalThis.document, place.value);
  yield* Effect.all([begin, goOn(place.value)], { concurrency: "unbounded", discard: true });
}, Effect.exit);

const noteStarted = Effect.fn(function* noteStarted(videoId: string) {
  yield* started;
  yield* tellWorker({ _tag: "NotePlay", videoId });
}, Effect.exit);

/** @hime5 extension.play-along.stop-playing */
export const stopPlaying = tellWorker({ _tag: "StopPlaying" }).pipe(
  Effect.map(() => hidePlaying(globalThis.document)),
  Effect.asVoid,
);

/** @hime5 extension.play-along.watched-videos */
const watchedVideos = Stream.make("opened").pipe(
  Stream.merge(pageChanges),
  Stream.map(() => videoIn(globalThis.location.href)),
  Stream.changesWith((before, after) => Equal.equals(before, after)),
);

const attended = (videoId: string): Effect.Effect<void> =>
  Effect.all([playAlong(videoId), noteStarted(videoId)], {
    concurrency: "unbounded",
    discard: true,
  });

/** @hime5 extension.play-along.attend-videos */
export const attendVideos = watchedVideos.pipe(
  Stream.switchMap((video) => {
    const attending = pipe(video, Option.match({ onNone: () => Effect.void, onSome: attended }));
    return Stream.fromEffect(attending);
  }),
  Stream.runDrain,
);
