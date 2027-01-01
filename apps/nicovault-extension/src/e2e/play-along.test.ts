import { layer } from "@effect/vitest";
import { Effect } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { act, shippedExtension } from "./extension.fixture.ts";
import { servedNiconico } from "./niconico.fixture.ts";
import { openedBy, playedPages, reachedVideo } from "./playing.fixture.ts";
import { choose, filledVault, press, steps } from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.play-along.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.play-along.nothing */
const NOTHING = 0;

const begun = (page: Page): Effect.Effect<void> =>
  act(() => page.locator("video").evaluate((video: HTMLVideoElement) => video.play()));

/** @hime5 extension.e2e.play-along.bar */
const BAR = ".nicovault-playing";

const playingFrom = Effect.fn(function* playingFrom(vault: Page, title: string, first: string) {
  const from = vault.getByRole("article", { name: title, exact: true });
  const page = yield* openedBy(press(from, "ここから続けて再生"), first);
  yield* act(() => page.locator(BAR).waitFor());
  return page;
});

layer(shippedExtension, FRESH)("a list that plays", (it) => {
  it.effect(
    "moves on when a video ends, passes one that is gone and is remembered at home",
    Effect.fn(function* playedOn() {
      yield* servedNiconico;
      yield* playedPages(["sm18"]);
      const vault = yield* filledVault;
      const page = yield* playingFrom(vault, "動画 20", "sm20");
      const place = yield* act(() => page.locator(BAR).textContent());
      yield* begun(page);
      yield* steps([reachedVideo(page, "sm19"), begun(page), reachedVideo(page, "sm17")]);
      const lately = vault.getByRole("region", { name: "最近見た" });
      yield* steps([
        choose(vault, "ホーム"),
        act(() => lately.getByRole("article", { name: "動画 20", exact: true }).waitFor()),
      ]);

      expect(place).toContain("すべての動画 1 / 20");
    }),
  );

  it.effect(
    "steps forward by hand and stops for good",
    Effect.fn(function* stopped() {
      yield* servedNiconico;
      yield* playedPages([]);
      const vault = yield* filledVault;
      const page = yield* playingFrom(vault, "動画 12", "sm12");
      yield* steps([
        press(page, "次の動画"),
        reachedVideo(page, "sm11"),
        press(page, "続けて再生をやめる"),
        act(() => page.locator(BAR).waitFor({ state: "detached" })),
        act(() => page.reload()),
        act(() => page.locator(".nicovault-watch").waitFor()),
      ]);
      const bars = yield* act(() => page.locator(BAR).count());

      expect(bars).toBe(NOTHING);
    }),
  );
});
