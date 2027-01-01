import { layer } from "@effect/vitest";
import { Array as Arr, Effect, Option } from "effect";
import { expect } from "vite-plus/test";

import { Extension, act, shippedExtension } from "./extension.fixture.ts";

/** @hime5 extension.e2e.isolation.reaches-niconico */
const REACHES_NICONICO =
  'fetch("https://www.nicovideo.jp/robots.txt").then(() => true).catch(() => false)';

layer(shippedExtension, { excludeTestServices: true })("the test browser", (it) => {
  it.effect(
    "keeps the service worker away from the real Niconico",
    Effect.fn(function* isolated() {
      const { context } = yield* Extension;
      const worker = yield* Option.match(Arr.head(context.serviceWorkers()), {
        onNone: () => act(() => context.waitForEvent("serviceworker")),
        onSome: Effect.succeed,
      });
      const hasReached = yield* act(() => worker.evaluate<boolean>(REACHES_NICONICO));

      expect(hasReached).toBe(false);
    }),
  );
});
