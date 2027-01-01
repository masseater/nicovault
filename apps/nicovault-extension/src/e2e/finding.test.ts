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

/** @hime5 extension.e2e.finding.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

const chosen = Effect.fn(function* chosen(
  page: Page,
  title: string,
  modifiers: readonly "Shift"[],
) {
  const tile = page.getByRole("article", { name: title, exact: true });
  yield* act(() => tile.hover());
  yield* act(() => tile.locator(".tile-check").click({ modifiers: [...modifiers] }));
});

const typed = (page: Page, text: string): Effect.Effect<void> =>
  steps([act(() => page.keyboard.press("/")), act(() => page.keyboard.type(text)), settle]);

layer(shippedExtension, FRESH)("finding a video", (it) => {
  it.effect(
    "searches every video from any place and returns with Escape",
    Effect.fn(function* searched() {
      const page = yield* filledVault;
      yield* steps([
        press(page, "新しいリスト"),
        settle,
        act(() => page.getByLabel("リストの名前").blur()),
        typed(page, "動画 1"),
      ]);
      const everywhere = yield* matchedCount(page, "11");
      const scope = page.getByRole("group", { name: "探す範囲" });
      yield* act(() => scope.getByRole("button", { name: VIEW_NAME }).click());
      const here = yield* matchedCount(page, "0");
      yield* steps([act(() => page.keyboard.press("Escape")), settle]);
      const title = yield* act(() => page.getByLabel("リストの名前").inputValue());

      expect([everywhere, here]).toStrictEqual(["11", "0"]);
      expect(title).toBe(VIEW_NAME);
    }),
  );
});

layer(shippedExtension, FRESH)("several videos at once", (it) => {
  it.effect(
    "go into a new list by a range and come back after a removal",
    Effect.fn(function* gathered() {
      const page = yield* filledVault;
      const dialog = page.getByRole("dialog");
      yield* steps([
        chosen(page, "動画 20", []),
        chosen(page, "動画 16", ["Shift"]),
        shown(page, "5 本を選択"),
        act(() => page.keyboard.press("v")),
        act(() => dialog.getByRole("textbox").fill("寝る前")),
        act(() => page.keyboard.press("Enter")),
        shown(page, "「寝る前」を作り、5 本を追加しました"),
        choose(page, "寝る前"),
      ]);
      const gatheredCount = yield* matchedCount(page, "5");
      yield* steps([
        choose(page, "すべての動画"),
        chosen(page, "動画 20", []),
        act(() => page.keyboard.press("Delete")),
        shown(page, "1 本を削除しました"),
      ]);
      const removed = yield* matchedCount(page, "19");
      yield* steps([press(page, "元に戻す"), choose(page, "寝る前")]);
      const restored = yield* matchedCount(page, "5");

      expect([gatheredCount, removed, restored]).toStrictEqual(["5", "19", "5"]);
    }),
  );
});
