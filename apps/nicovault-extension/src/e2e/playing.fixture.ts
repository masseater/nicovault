import { Array as Arr, Effect, String as Str, pipe } from "effect";
import type { Page } from "playwright";

import { Extension, act } from "./extension.fixture.ts";
import { HTML, WATCH_PAGE } from "./niconico.fixture.ts";

/** @hime5 extension.e2e.playing.second */
const SECOND = 1333;

/** @hime5 extension.e2e.playing.silence */
const SILENCE = {
  head: "UklGRsQPAABXQVZFZm10IBAAAAABAAEAoA8AAKAPAAABAAgAZGF0YaAPAACA",
  second: pipe("gICA", Str.repeat(SECOND)),
};

/** @hime5 extension.e2e.playing.player */
const PLAYER = `<video data-name="video-content" src="data:audio/wav;base64,${SILENCE.head}${SILENCE.second}"></video>`;

/** @hime5 extension.e2e.playing.played-pages */
export const playedPages = Effect.fn(function* playedPages(gone: readonly string[]) {
  const { context } = yield* Extension;
  yield* act(() =>
    context.route("https://www.nicovideo.jp/watch/**", (route) => {
      const isGone = pipe(
        gone,
        Arr.some((videoId) => pipe(route.request().url(), Str.endsWith(`/${videoId}`))),
      );
      const bodies = [`${WATCH_PAGE}${PLAYER}`, WATCH_PAGE];
      return route.fulfill({ ...HTML, body: bodies[Number(isGone)] ?? WATCH_PAGE });
    }),
  );
});

export const openedBy = Effect.fn(function* openedBy(press: Effect.Effect<void>, first: string) {
  const { context } = yield* Extension;
  const [page] = yield* Effect.all([act(() => context.waitForEvent("page")), press], {
    concurrency: "unbounded",
  });
  yield* act(() => page.goto(`https://www.nicovideo.jp/watch/${first}`));
  return page;
});

export const reachedVideo = (page: Page, videoId: string): Effect.Effect<void> =>
  act(() => page.waitForURL(`https://www.nicovideo.jp/watch/${videoId}`, { timeout: 20_000 }));
