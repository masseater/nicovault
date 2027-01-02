import { extensionAreaLayer } from "@nicovault/storage/extension-area";
import { Effect, Layer, Stream, SubscriptionRef } from "effect";

import { MylistFollowing, mylistFollowingLayer } from "#/mylist-following/index.ts";
import { niconicoLayer } from "#/niconico/index.ts";

import { answerPresses } from "./answer-presses.ts";
import { pageChanges } from "./page-changes.ts";
import { placeButtons } from "./place-buttons.ts";
import { attendVideos } from "./play-along.ts";
import { markSaved, noMarks, saveLikes } from "./shown-marks.ts";

import styles from "./styles.css?inline";

/** @hime5 extension.content-niconico.between-draws */
const BETWEEN_DRAWS = "50 millis";

/** @hime5 extension.content-niconico.styled */
const styled = Effect.promise(() => {
  const sheet = new CSSStyleSheet();
  globalThis.document.adoptedStyleSheets.push(sheet);
  return sheet.replace(styles);
});

/** @hime5 extension.content-niconico.hooked */
const hooked = Effect.gen(function* hooked() {
  const following = yield* MylistFollowing;
  yield* styled;
  const shown = yield* noMarks;
  const draws = SubscriptionRef.changes(shown).pipe(
    Stream.merge(pageChanges),
    Stream.runForEach(
      Effect.fn(function* draw() {
        const marks = yield* SubscriptionRef.get(shown);
        placeButtons(globalThis.document, marks);
        yield* Effect.sleep(BETWEEN_DRAWS);
      }),
    ),
  );
  const waiting = following.catchUp.pipe(Effect.ignore({ log: "Warn" }));
  const pressed = [markSaved(shown), saveLikes(shown), answerPresses(shown)];
  yield* Effect.all([...pressed, draws, waiting, attendVideos], {
    concurrency: "unbounded",
    discard: true,
  });
});

/** @hime5 extension.content-niconico.platform-layer */
const platformLayer = mylistFollowingLayer.pipe(
  Layer.provideMerge([niconicoLayer, extensionAreaLayer]),
);

hooked.pipe(Effect.provide(platformLayer), Effect.runFork);
