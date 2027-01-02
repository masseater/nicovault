import { layer } from "@effect/vitest";
import { Array as Arr, Effect, pipe } from "effect";
import type { Locator, Page } from "playwright";
import { expect } from "vite-plus/test";

import { act, openVault, shippedExtension } from "./extension.fixture.ts";
import { VIEW_NAME, choose, filledVault, press, settle, steps } from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.arranging.titles */
const TITLES = ["動画 1", "動画 2", "動画 3", "動画 4"];

const tile = (page: Page, title: string): Locator =>
  page.getByRole("article", { name: title, exact: true });

const select = (page: Page, title: string): Effect.Effect<void> =>
  act(() => tile(page, title).locator(".tile-check").click());

const titlesIn = Effect.fn(function* titlesIn(page: Page) {
  yield* settle;
  return yield* act(() => page.locator(".tile-title").allTextContents());
});

const listsIn = Effect.fn(function* listsIn(page: Page, place: string) {
  yield* settle;
  return yield* act(() => page.locator(place).allTextContents());
});

const dragged = (from: Locator, to: Locator): Effect.Effect<void> => act(() => from.dragTo(to));

const named = (page: Page, name: string): Effect.Effect<void> =>
  steps([
    press(page, "新しいリスト"),
    settle,
    act(() => page.getByLabel("リストの名前").fill(name)),
    settle,
  ]);

const listOfFour = Effect.fn(function* listOfFour() {
  const page = yield* filledVault;
  yield* steps([
    press(page, "新しいリスト"),
    choose(page, "すべての動画"),
    ...pipe(
      TITLES,
      Arr.map((title) => select(page, title)),
    ),
    press(page.getByRole("toolbar", { name: "選択した動画" }), "リストに追加"),
    act(() => page.getByRole("dialog").getByText(VIEW_NAME, { exact: true }).click()),
    settle,
    act(() => page.keyboard.press("Escape")),
    choose(page, VIEW_NAME),
  ]);
  return page;
});

const sideList = (page: Page, name: string): Locator =>
  page.locator(".views-own .view-button").filter({ hasText: name });

const card = (page: Page, name: string): Locator =>
  page.locator(".list-card").filter({ hasText: name });

/** @hime5 extension.e2e.arranging.three-lists */
const threeLists = Effect.gen(function* threeLists() {
  const page = yield* filledVault;
  yield* steps([named(page, "作業用"), named(page, "歌"), named(page, "ゲーム")]);
  return page;
});

layer(shippedExtension, { buildPerTest: true, excludeTestServices: true })("arranging", (it) => {
  it.effect(
    "moves the videos of a list by dragging and keeps the order",
    Effect.fn(function* moved() {
      const page = yield* listOfFour();
      const first = yield* titlesIn(page);
      yield* dragged(tile(page, "動画 1").locator(".thumbnail"), tile(page, "動画 4"));
      const second = yield* titlesIn(page);
      yield* dragged(tile(page, "動画 1").locator(".tile-owner"), tile(page, "動画 3"));
      const again = yield* openVault();
      yield* choose(again, VIEW_NAME);
      const third = yield* titlesIn(again);

      expect([first, second, third]).toStrictEqual([
        ["動画 4", "動画 3", "動画 2", "動画 1"],
        ["動画 1", "動画 4", "動画 3", "動画 2"],
        ["動画 4", "動画 3", "動画 1", "動画 2"],
      ]);
    }),
  );

  it.effect(
    "moves the selected videos together, to either end, and takes it back",
    Effect.fn(function* together() {
      const page = yield* listOfFour();
      yield* steps([select(page, "動画 4"), select(page, "動画 2")]);
      yield* dragged(tile(page, "動画 4"), tile(page, "動画 1"));
      const last = yield* titlesIn(page);
      yield* press(page, "先頭へ移動");
      const front = yield* titlesIn(page);
      yield* press(page, "元に戻す");
      const undone = yield* titlesIn(page);

      expect([last, front, undone]).toStrictEqual([
        ["動画 3", "動画 1", "動画 4", "動画 2"],
        ["動画 4", "動画 2", "動画 3", "動画 1"],
        ["動画 3", "動画 1", "動画 4", "動画 2"],
      ]);
    }),
  );
});

layer(shippedExtension, { buildPerTest: true, excludeTestServices: true })(
  "arranging lists",
  (it) => {
    it.effect(
      "moves the lists by dragging at the side and at home",
      Effect.fn(function* lists() {
        const page = yield* threeLists;
        yield* dragged(sideList(page, "ゲーム"), sideList(page, "作業用"));
        const atSide = yield* listsIn(page, ".views-own .view-name");
        yield* choose(page, "ホーム");
        yield* dragged(card(page, "ゲーム"), card(page, "歌"));
        const atHome = yield* listsIn(page, ".list-card .list-card-name");

        expect([atSide, atHome]).toStrictEqual([
          ["ゲーム", "作業用", "歌"],
          ["作業用", "歌", "ゲーム"],
        ]);
      }),
    );

    it.effect(
      "takes a video dropped on a list at the side",
      Effect.fn(function* taken() {
        const page = yield* threeLists;
        yield* choose(page, "すべての動画");
        yield* dragged(tile(page, "動画 20"), sideList(page, "歌"));
        yield* choose(page, "歌");
        const inside = yield* titlesIn(page);

        expect(inside).toStrictEqual(["動画 20"]);
      }),
    );
  },
);
