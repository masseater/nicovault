import { layer } from "@effect/vitest";
import { Effect } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { Extension, act, openVault, shippedExtension } from "./extension.fixture.ts";
import { openNiconico, vaultTabs } from "./niconico.fixture.ts";
import { matchedCount, press, settle, steps } from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.mylist-import.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.mylist-import.only-one */
const ONLY_ONE = 1;

/** @hime5 extension.e2e.mylist-import.together */
const TOGETHER = { concurrency: "unbounded" } as const;

/** @hime5 extension.e2e.mylist-import.entry */
const ENTRY = ".MylistSideContainer-categoryList .nicovault-import";

const openedByEntry = Effect.fn(function* openedByEntry(page: Page) {
  const { context } = yield* Extension;
  const opening = act(() => context.waitForEvent("page"));
  const pressing = act(() => page.locator(ENTRY).click());
  const [vault] = yield* Effect.all([opening, pressing], TOGETHER);
  return vault;
});

const imported = Effect.fn(function* imported(vault: Page, button: string, wanted: string) {
  const dialog = vault.locator("dialog[open]");
  yield* press(dialog, button);
  yield* act(() => dialog.getByText("完了").waitFor());
  const troubles = yield* act(() => dialog.locator(".troubles li").allTextContents());
  const close = dialog.getByRole("button", { name: "閉じる", exact: true }).last();
  yield* steps([act(() => close.click()), settle]);
  const matched = yield* matchedCount(vault, wanted);
  return { matched, troubles };
});

layer(shippedExtension, FRESH)("the lists of the account", (it) => {
  it.effect(
    "join the pool in one press, past hidden videos and a list that fails",
    Effect.fn(function* whole() {
      const page = yield* openNiconico("/my/mylist");
      const vault = yield* openedByEntry(page);
      const { matched, troubles } = yield* imported(vault, "5 個のリストを取り込む", "6");
      const [likes, item, list] = troubles;

      expect(matched).toBe("6");
      expect(likes).toContain("いいねした動画: これより前はニコニコが返しません");
      expect(item).toContain("作業用: 1 件を読めませんでした");
      expect(list).toContain("壊れた一覧: GET /v1/users/me/mylists/8?page=1");
    }),
  );

  it.effect(
    "leave out what is unchecked and use the vault tab that is there",
    Effect.fn(function* chosen() {
      const { context } = yield* Extension;
      const page = yield* openNiconico("/my/mylist");
      const vault = yield* openVault();
      const dialog = vault.locator("dialog[open]");
      yield* steps([
        act(() => page.bringToFront()),
        act(() => page.locator(ENTRY).click()),
        act(() => dialog.getByText("すべてのリスト").click()),
        act(() => dialog.getByText("最後の一覧").click()),
      ]);
      const { matched } = yield* imported(vault, "1 個のリストを取り込む", "1");

      expect(matched).toBe("1");
      expect(vaultTabs(context)).toHaveLength(ONLY_ONE);
    }),
  );
});
