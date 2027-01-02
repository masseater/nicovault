import { VideoId } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { storedValue } from "@nicovault/storage/extension-area";
import { Array as Arr, Effect, Option, Schema, String as Str, pipe } from "effect";

import { callChrome } from "#/chrome/index.ts";
import { PlayingPlace } from "#/worker-protocol/index.ts";

/** @hime5 extension.play-queue.queue */
const Queue = Schema.Struct({
  tabId: Schema.Int,
  name: Schema.String,
  videoIds: Schema.Array(VideoId),
});

/** @hime5 extension.play-queue.stored-queue */
const storedQueue = storedValue("playQueue", Queue);

/** @hime5 extension.play-queue.step */
const STEP = 1;

/** @hime5 extension.play-queue.stop-playing */
export const stopPlaying = storedQueue.remove;

const addressOf = (videoId: string): string => `https://www.nicovideo.jp/watch/${videoId}`;

const isPlayingIn =
  ({ videoIds }: typeof Queue.Type) =>
  ({ url = "" }: chrome.tabs.Tab): boolean =>
    pipe(
      videoIds,
      Arr.some((videoId) => pipe(url, Str.startsWith(addressOf(videoId)))),
    );

const reusable = Effect.fn(
  function* reusable() {
    const known = yield* storedQueue.read;
    const queue = yield* Effect.fromOption(known);
    const tab = yield* callChrome(() => chrome.tabs.get(queue.tabId));
    return pipe(Option.some(tab), Option.filter(isPlayingIn(queue)));
  },
  Effect.catchTags({
    ChromeFailed: () => Effect.succeedNone,
    NoSuchElementError: () => Effect.succeedNone,
  }),
);

const opened = Effect.fn(function* opened(url: string) {
  const tab = yield* reusable();
  if (Option.isNone(tab)) {
    return yield* callChrome(() => chrome.tabs.create({ url }));
  }
  const { id, windowId } = tab.value;
  const tabId = yield* Effect.fromNullishOr(id);
  yield* callChrome(() => chrome.windows.update(windowId, { focused: true }));
  yield* callChrome(() => chrome.tabs.update(tabId, { url, active: true }));
  return tab.value;
});

/** @stability unstable */
export const startPlaying = Effect.fn(function* startPlaying({
  name,
  videoIds,
}: Pick<typeof Queue.Type, "name" | "videoIds">) {
  const first = yield* Effect.fromOption(Arr.head(videoIds));
  const { id } = yield* opened(addressOf(first));
  const tabId = yield* Effect.fromNullishOr(id);
  yield* storedQueue.write({ tabId, name, videoIds });
});

const titled = Effect.fn(function* titled(videoId: string) {
  const { videos } = yield* Vault;
  const title = yield* videos.titleOf(videoId);
  return { videoId, title };
});

const at = (videoIds: readonly string[], index: number): Option.Option<string> =>
  pipe(videoIds, Arr.get(index));

const placeIn = Effect.fn(function* placeIn({ name, videoIds }: typeof Queue.Type, index: number) {
  const next = yield* pipe(
    at(videoIds, index + STEP),
    Option.map((videoId) => titled(videoId)),
    Effect.transposeOption,
  );
  return PlayingPlace.make({
    name,
    place: index + STEP,
    total: videoIds.length,
    previous: at(videoIds, index - STEP),
    next,
  });
});

/** @stability unstable */
export const placeOf = Effect.fn(function* placeOf(tabId: number, videoId: string) {
  const known = yield* storedQueue.read;
  const found = pipe(
    known,
    Option.filter((queue) => queue.tabId === tabId),
    Option.flatMap((queue) =>
      pipe(
        queue.videoIds,
        Arr.findFirstIndex((queuedId) => queuedId === videoId),
        Option.map((index) => placeIn(queue, index)),
      ),
    ),
  );
  return yield* Effect.transposeOption(found);
});

/** @stability unstable */
export const leftTab = Effect.fn(function* leftTab(tabId: number) {
  const known = yield* storedQueue.read;
  if (
    pipe(
      known,
      Option.exists((queue) => queue.tabId === tabId),
    )
  ) {
    yield* stopPlaying;
  }
});
