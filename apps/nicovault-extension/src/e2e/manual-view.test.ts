import { layer } from "@effect/vitest";
import { Effect } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { act, shippedExtension } from "./extension.fixture.ts";
import {
  VIEW_NAME,
  choose,
  filledVault,
  matchedCount,
  press,
  settle,
  shown,
  steps,
} from "./vault-page.fixture.ts";

const tile = (page: Page, title: string): ReturnType<Page["getByRole"]> =>
  page.getByRole("article", { name: title, exact: true });

const added = (page: Page, title: string): Effect.Effect<void> =>
  steps([
    choose(page, "すべての動画"),
    press(tile(page, title), "ビューに追加"),
    act(() => page.getByRole("dialog").getByText(VIEW_NAME, { exact: true }).click()),
    act(() => page.getByRole("dialog").getByRole("button", { name: "閉じる" }).last().click()),
    choose(page, VIEW_NAME),
    act(() => tile(page, title).waitFor()),
  ]);

const conditioned = (page: Page, text: string): Effect.Effect<void> =>
  steps([
    act(() => page.getByLabel("条件を足す").first().selectOption("Text")),
    act(() => page.getByRole("searchbox", { name: "文字" }).fill(text)),
    settle,
  ]);

layer(shippedExtension, { buildPerTest: true, excludeTestServices: true })("a view", (it) => {
  it.effect(
    "starts empty, keeps what was added by hand and takes more by a condition",
    Effect.fn(function* kept() {
      const page = yield* filledVault;
      yield* steps([
        press(page, "ビューを作る"),
        shown(page, "このビューに動画はまだありません"),
        added(page, "動画 20"),
      ]);
      const byHand = yield* matchedCount(page, "1");
      yield* conditioned(page, "動画 3");
      const both = yield* matchedCount(page, "2");
      yield* steps([press(page, "文字の条件を消す"), settle]);
      const left = yield* matchedCount(page, "1");
      yield* steps([
        press(tile(page, "動画 20"), "このビューから外す"),
        shown(page, "このビューに動画はまだありません"),
      ]);

      expect([byHand, both, left]).toStrictEqual(["1", "2", "1"]);
    }),
  );
});
