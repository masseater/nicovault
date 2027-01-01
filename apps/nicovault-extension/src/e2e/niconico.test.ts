import { layer } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { expect } from "vite-plus/test";

import { Extension, act, openVault, shippedExtension } from "./extension.fixture.ts";
import { openNiconico, pressed, servedNiconico, vaultTabs } from "./niconico.fixture.ts";
import { matchedCount, press, settle, shown, steps } from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.niconico.mylist */
const MYLIST = '[data-element-name="mylist"]';

/** @hime5 extension.e2e.niconico.watch-button */
const WATCH_BUTTON = ".nicovault-watch";

/** @hime5 extension.e2e.niconico.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.niconico.only-one */
const ONLY_ONE = 1;

layer(shippedExtension, FRESH)("the mylist button", (it) => {
  it.effect(
    "toggles without the modal and opens it with Shift",
    Effect.fn(function* overridden() {
      const page = yield* openNiconico("/watch/sm9");
      const mylist = page.locator(MYLIST);
      yield* steps([
        pressed(page, WATCH_BUTTON, false),
        act(() => mylist.click()),
        pressed(page, WATCH_BUTTON, true),
      ]);
      const plain = yield* act(() => page.title());
      yield* steps([act(() => mylist.click({ modifiers: ["Shift"] })), settle]);
      const shifted = yield* act(() => page.title());
      yield* pressed(page, WATCH_BUTTON, true);

      expect(plain).toBe("watch");
      expect(shifted).toBe("native");
    }),
  );
});

layer(shippedExtension, FRESH)("the single pool", (it) => {
  it.effect(
    "follows saves and removals without asking a model",
    Effect.fn(function* followed() {
      const { asked } = yield* Extension;
      const page = yield* openNiconico("/watch/sm9");
      const button = page.locator(WATCH_BUTTON);
      yield* steps([act(() => button.click()), pressed(page, WATCH_BUTTON, true)]);
      const vault = yield* openVault();
      yield* steps([
        shown(vault, "動画 sm9"),
        act(() => page.bringToFront()),
        act(() => button.click()),
        pressed(page, WATCH_BUTTON, false),
        settle,
      ]);
      const matched = yield* matchedCount(vault);
      const sent = yield* Ref.get(asked);

      expect(matched).toBe("0");
      expect(sent).toStrictEqual([]);
    }),
  );

  it.effect(
    "takes saves from a list, marks other tabs and opens one vault tab",
    Effect.fn(function* listed() {
      const { context } = yield* Extension;
      const other = yield* openNiconico("/watch/sm9");
      const list = yield* openNiconico("/ranking");
      const openVaultTab = act(() => list.locator(".nicovault-open").click());
      yield* steps([
        act(() => list.locator(".nicovault-card").first().click()),
        pressed(list, ".nicovault-card", true),
        pressed(other, WATCH_BUTTON, true),
        openVaultTab,
        settle,
        act(() => list.bringToFront()),
        openVaultTab,
        settle,
      ]);

      expect(list.url()).toBe("https://www.nicovideo.jp/ranking");
      expect(vaultTabs(context)).toHaveLength(ONLY_ONE);
    }),
  );
});

layer(shippedExtension, FRESH)("the lists of the account", (it) => {
  it.effect(
    "join the pool once each",
    Effect.fn(function* imported() {
      yield* servedNiconico;
      const vault = yield* openVault();
      const dialog = vault.locator("dialog[open]");
      yield* steps([
        act(() => vault.getByRole("button", { name: "マイリストを取り込む" }).first().click()),
        act(() => dialog.getByText("作業用").click()),
        act(() => dialog.getByText("あとで見る").click()),
        press(dialog, "取り込む"),
        act(() => dialog.getByRole("button", { name: "閉じる", exact: true }).last().click()),
        settle,
      ]);
      const matched = yield* matchedCount(vault);

      expect(matched).toBe("3");
    }),
  );
});
