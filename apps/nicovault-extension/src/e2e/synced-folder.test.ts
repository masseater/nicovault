import { layer } from "@effect/vitest";
import { Effect } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { Extension, act, openVault, shippedExtension } from "./extension.fixture.ts";
import { saved } from "./niconico-answers.fixture.ts";
import { openNiconico } from "./niconico.fixture.ts";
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

/** @hime5 extension.e2e.synced-folder.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.synced-folder.file */
const FILE = "nicovault.json";

/** @hime5 extension.e2e.synced-folder.foreign */
const FOREIGN = "not a vault";

/** @hime5 extension.e2e.synced-folder.private-folder */
const privateFolder = Extension.pipe(
  Effect.flatMap(({ context }) =>
    act(() =>
      context.addInitScript(() => {
        Object.assign(globalThis, {
          showDirectoryPicker: () => globalThis.navigator.storage.getDirectory(),
        });
      }),
    ),
  ),
);

/** @hime5 extension.e2e.synced-folder.synced-file */
const syncedFile = `navigator.storage.getDirectory()
  .then((folder) => folder.getFileHandle("${FILE}", { create: true }))`;

/** @hime5 extension.e2e.synced-folder.synced-text */
const syncedText = `${syncedFile}.then((handle) => handle.getFile()).then((file) => file.text())`;

const textIn = (page: Page): Effect.Effect<unknown> => act(() => page.evaluate(syncedText));

const holding = (page: Page, text: string): Effect.Effect<unknown> =>
  act(() =>
    page.evaluate(`new Promise((resolve) => {
      const look = () => ${syncedText}.then((text) => text.includes("${text}") && resolve(text));
      chrome.storage.onChanged.addListener(look);
      look();
    })`),
  );

const filledWith = (page: Page, text: string): Effect.Effect<unknown> =>
  act(() =>
    page.evaluate(`${syncedFile}
      .then((handle) => handle.createWritable())
      .then((writing) => writing.write("${text}").then(() => writing.close()))`),
  );

const wiped = (page: Page): Effect.Effect<unknown> =>
  act(() =>
    page.evaluate(`Promise.all(["nicovault", "nicovault-folder"].map((name) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = resolve;
        request.onerror = reject;
      }))).then(() => chrome.storage.local.clear())`),
  );

const choosesFolder = (page: Page): Effect.Effect<void> =>
  steps([
    press(page, "設定"),
    press(page, "フォルダを選ぶ"),
    shown(page, "フォルダと同期しました"),
    act(() => page.keyboard.press("Escape")),
  ]);

layer(shippedExtension, FRESH)("a vault kept in a folder", (it) => {
  it.effect(
    "comes back after the browser lost everything",
    Effect.fn(function* cameBack() {
      yield* privateFolder;
      const page = yield* filledVault;
      yield* steps([choosesFolder(page), press(page, VIEW_NAME), holding(page, VIEW_NAME)]);
      yield* steps([
        wiped(page),
        act(() => page.reload()),
        press(page, "同期フォルダから戻す"),
        shown(page, "20 件の動画を読み込みました"),
        choose(page, "すべての動画"),
      ]);
      const matched = yield* matchedCount(page, "20");
      const lists = yield* act(() => page.locator(".sidebar").textContent());

      expect(matched).toBe("20");
      expect(lists).toContain(VIEW_NAME);
    }),
  );

  it.effect(
    "holds a video that was saved while the vault page was closed",
    Effect.fn(function* savedElsewhere() {
      yield* privateFolder;
      const page = yield* openVault();
      yield* steps([choosesFolder(page), act(() => page.close())]);
      const watching = yield* openNiconico("/watch/sm9");
      yield* saved(watching);
      const later = yield* openVault();
      const text = yield* holding(later, "sm9");

      expect(text).toContain("sm9");
    }),
  );
});

layer(shippedExtension, FRESH)("a folder with another file of that name", (it) => {
  it.effect(
    "is left as it is",
    Effect.fn(function* left() {
      yield* privateFolder;
      const page = yield* filledVault;
      yield* steps([
        filledWith(page, FOREIGN),
        press(page, "設定"),
        press(page, "フォルダを選ぶ"),
        act(() => page.keyboard.press("Escape")),
        act(() => page.getByRole("button", { name: "フォルダを選び直す" }).waitFor()),
        settle,
      ]);
      const text = yield* textIn(page);

      expect(text).toBe(FOREIGN);
    }),
  );
});
