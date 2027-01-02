import { Effect, Stream } from "effect";

import { createView, openImport, openVault, putInView } from "./change-video.ts";
import { Press, pagePresses } from "./page-presses.ts";
import { moveTo, stopPlaying } from "./play-along.ts";
import { toggled } from "./shown-marks.ts";
import type { Shown } from "./shown-marks.ts";

const answered = Effect.fn(function* answered(shown: Shown, press: typeof Press.Type) {
  yield* Press.match(press, {
    Toggled: ({ videoId }) => toggled(shown, videoId),
    Opened: () => openVault,
    Imported: () => openImport,
    Created: ({ name, videoId }) => createView(videoId, name),
    Moved: ({ videoId }) => moveTo(videoId),
    Stopped: () => stopPlaying,
    Placed: ({ isInside, videoId, viewId }) => putInView({ isInside, videoId, viewId }),
  });
}, Effect.exit);

/** @stability unstable */
export const answerPresses = Effect.fn(function* answerPresses(shown: Shown) {
  yield* pagePresses.pipe(
    Stream.mapEffect((press) => answered(shown, press), { concurrency: "unbounded" }),
    Stream.runDrain,
  );
});
