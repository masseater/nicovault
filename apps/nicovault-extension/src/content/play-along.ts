import { ContentResponse } from "@nicovault/schema";
import type { PlayingPlace } from "@nicovault/schema";
import { Effect, Equal, Option, Stream, pipe } from "effect";

import { sent } from "./change-video.ts";
import { begin, missing, over, started } from "./content-video.ts";
import { videoIn } from "./find-video.ts";
import { pageChanges } from "./page-changes.ts";
import { hidePlaying, showPlaying } from "./play-bar.ts";

type Place = typeof PlayingPlace.Type;

const findPlace = Effect.fn(function* findPlace(videoId: string) {
  const answer = yield* sent({ _tag: "FindPlace", videoId });
  if (ContentResponse.guards.Place(answer)) {
    return answer.place;
  }
  return Option.none<Place>();
});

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
  const place = yield* findPlace(videoId);
  if (Option.isNone(place)) {
    hidePlaying();
    return;
  }
  showPlaying(place.value);
  yield* Effect.all([begin, goOn(place.value)], { concurrency: "unbounded", discard: true });
}, Effect.exit);

const noteStarted = Effect.fn(function* noteStarted(videoId: string) {
  yield* started;
  yield* sent({ _tag: "NotePlay", videoId });
}, Effect.exit);

/** @hime5 extension.play-along.stop-playing */
export const stopPlaying = sent({ _tag: "StopPlaying" }).pipe(
  Effect.map(() => hidePlaying()),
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
