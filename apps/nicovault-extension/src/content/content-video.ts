import type { Cause } from "effect";
import { Array as Arr, Effect, Option, Queue, Schedule, Stream, pipe } from "effect";

/** @hime5 extension.content-video.selector */
const CONTENT = 'video[data-name="video-content"]';

/** @hime5 extension.content-video.near-end */
const NEAR_END = 1;

/** @hime5 extension.content-video.just-opened */
const JUST_OPENED = 2;

/** @hime5 extension.content-video.look-again */
const LOOK_AGAIN = Schedule.spaced("400 millis");

/** @hime5 extension.content-video.gives-up */
const GIVES_UP = "40 seconds";

/** @hime5 extension.content-video.page-settles */
const PAGE_SETTLES = "10 seconds";

/** @hime5 extension.content-video.captured */
const CAPTURED = { capture: true };

const telling =
  (queue: Queue.Enqueue<HTMLVideoElement, Cause.Done>) =>
  ({ target }: Event): void => {
    if (target instanceof HTMLVideoElement && target.matches(CONTENT)) {
      Queue.offerUnsafe(queue, target);
    }
  };

const eventsOf = (kind: "pause" | "playing" | "ended"): Stream.Stream<HTMLVideoElement> =>
  Stream.callback((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const listen = telling(queue);
        globalThis.document.addEventListener(kind, listen, CAPTURED);
        return listen;
      }),
      (listen) =>
        Effect.sync(() => {
          globalThis.document.removeEventListener(kind, listen, CAPTURED);
        }),
    ),
  );

/** @hime5 extension.content-video.started */
export const started = eventsOf("playing").pipe(Stream.runHead);

const isOver = ({ currentTime, duration, ended }: HTMLVideoElement): boolean =>
  ended || duration - currentTime < NEAR_END;

/** @hime5 extension.content-video.over */
export const over = eventsOf("pause").pipe(
  Stream.merge(eventsOf("ended")),
  Stream.filter(isOver),
  Stream.runHead,
);

/** @hime5 extension.content-video.ready */
const ready = Effect.suspend(() => {
  const videos = [...globalThis.document.querySelectorAll("video")];
  const isQuiet = pipe(
    videos,
    Arr.every(({ paused }) => paused),
  );
  return pipe(
    Option.fromNullOr(globalThis.document.querySelector<HTMLVideoElement>(CONTENT)),
    Option.filter(({ readyState }) => isQuiet && readyState >= HTMLMediaElement.HAVE_FUTURE_DATA),
    Effect.fromOption,
  );
});

/** @hime5 extension.content-video.begin */
export const begin = ready.pipe(
  Effect.retry(LOOK_AGAIN),
  Effect.timeout(GIVES_UP),
  Effect.filterOrFail(({ currentTime }) => currentTime < JUST_OPENED),
  Effect.flatMap((video) =>
    Effect.tryPromise({ try: () => video.play(), catch: () => "blocked" as const }),
  ),
  Effect.ignore({ log: "Debug" }),
);

/** @hime5 extension.content-video.missing */
export const missing = Effect.sleep(PAGE_SETTLES).pipe(
  Effect.flatMap(() =>
    Effect.sync(() => Option.fromNullOr(globalThis.document.querySelector("video"))),
  ),
  Effect.filterOrElse(Option.isNone, () => Effect.never),
);
