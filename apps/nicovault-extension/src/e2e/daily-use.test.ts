import { layer } from "@effect/vitest";
import { Effect } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { act, openVault, shippedExtension } from "./extension.fixture.ts";
import {
  OK,
  WATCH_BUTTON,
  WRITES,
  answering,
  reached,
  saved,
  writesFrom,
} from "./niconico-answers.fixture.ts";
import { hiddenItem, listItem, openNiconico, servedNiconico } from "./niconico.fixture.ts";
import { pressed } from "./pressed.fixture.ts";
import {
  VIEW_NAME,
  choose,
  filledVault,
  followingMylist,
  matchedCount,
  press,
  settle,
  shown,
  steps,
} from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.daily-use.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.daily-use.once */
const ONCE = 1;

/** @hime5 extension.e2e.daily-use.gone */
const GONE = "削除・非公開";

/** @hime5 extension.e2e.daily-use.deleted */
const DELETED = {
  path: "https://www.nicovideo.jp/api/watch/**",
  status: 400,
  json: { meta: { errorCode: "FORBIDDEN" }, data: { reasonCode: "ADMINISTRATOR_DELETE_VIDEO" } },
};

/** @hime5 extension.e2e.daily-use.logged-out */
const LOGGED_OUT = {
  path: "/mylists",
  status: 401,
  json: { meta: { errorCode: "UNAUTHORIZED" } },
};

/** @hime5 extension.e2e.daily-use.too-many */
const TOO_MANY = { path: "/mylists/9?*", status: 429, json: {}, times: ONCE };

const noted = (page: Page): Effect.Effect<string> =>
  act(() => page.getByRole("alert").last().textContent()).pipe(Effect.map(String));

layer(shippedExtension, FRESH)("a mylist that cannot be changed now", (it) => {
  it.effect(
    "takes the video after the next login",
    Effect.fn(function* caughtUp() {
      yield* followingMylist;
      const page = yield* openNiconico("/watch/sm9");
      yield* answering(page, LOGGED_OUT);
      yield* saved(page);
      const note = yield* noted(page);
      const writes = writesFrom(page);
      yield* answering(page, {
        path: "/mylists",
        status: OK,
        json: { data: { mylists: [{ id: 30, name: "NicoVault", itemsCount: 0 }] } },
      });
      yield* steps([
        act(() => page.reload()),
        pressed(page, WATCH_BUTTON, true),
        settle,
        act(() => page.reload()),
        pressed(page, WATCH_BUTTON, true),
        settle,
        reached(writes, WRITES.one),
      ]);

      expect(note).toContain("ログイン後に自動で入ります");
      expect(writes).toStrictEqual(["POST /v1/users/me/mylists/30/items?itemId=sm9"]);
    }),
  );

  it.effect(
    "is still found after its owner renamed it",
    Effect.fn(function* renamed() {
      yield* followingMylist;
      const page = yield* openNiconico("/watch/sm9");
      yield* saved(page);
      yield* answering(page, {
        path: "/mylists",
        status: OK,
        json: { data: { mylists: [{ id: 30, name: "あとで整理", itemsCount: 1 }] } },
      });
      const writes = writesFrom(page);
      yield* act(() => page.goto("https://www.nicovideo.jp/watch/sm10"));
      yield* saved(page);
      yield* reached(writes, WRITES.one);

      expect(writes).toStrictEqual(["POST /v1/users/me/mylists/30/items?itemId=sm10"]);
    }),
  );
});

layer(shippedExtension, FRESH)("a video that is gone", (it) => {
  it.effect(
    "is not saved and the button says why",
    Effect.fn(function* explained() {
      const page = yield* openNiconico("/watch/sm9");
      yield* steps([answering(page, DELETED), act(() => page.locator(WATCH_BUTTON).click())]);
      const note = yield* noted(page);
      yield* pressed(page, WATCH_BUTTON, false);

      expect(note).toBe("この動画は削除されたか、非公開になっています");
    }),
  );

  it.effect(
    "is marked the next day without leaving the vault",
    Effect.fn(function* marked() {
      const vault = yield* filledVault;
      yield* servedNiconico;
      yield* answering(vault, {
        path: "/mylists/9?*",
        status: OK,
        json: {
          data: { mylist: { items: [hiddenItem("sm20"), listItem("sm77")], hasNext: false } },
        },
      });
      yield* steps([act(() => vault.reload()), choose(vault, "すべての動画"), shown(vault, GONE)]);
      const tile = vault.getByRole("article", { name: "動画 20" });
      const text = yield* act(() => tile.textContent());
      const matched = yield* matchedCount(vault, "20");

      expect(text).toContain(GONE);
      expect(matched).toBe("20");
    }),
  );
});

const importedLast = (vault: Page): Effect.Effect<void> => {
  const dialog = vault.locator("dialog[open]");
  return steps([
    act(() =>
      vault.evaluate(() => {
        globalThis.location.assign("#import");
      }),
    ),
    act(() => dialog.getByText("すべてのリスト").click()),
    act(() => dialog.getByText("最後の一覧").click()),
    press(dialog, "1 個のリストを取り込む"),
    shown(vault, "取り込み完了"),
    press(vault, "取り込みの結果を閉じる"),
    choose(vault, "すべての動画"),
  ]);
};

/** @hime5 extension.e2e.daily-use.limited-vault */
const limitedVault = Effect.gen(function* limitedVault() {
  yield* servedNiconico;
  const vault = yield* openVault();
  yield* steps([settle, answering(vault, DELETED), answering(vault, TOO_MANY)]);
  return vault;
});

layer(shippedExtension, FRESH)("an import that is done again", (it) => {
  it.effect(
    "waits out a limit, keeps views and sees a video come back",
    Effect.fn(function* again() {
      const vault = yield* limitedVault;
      const tile = vault.getByRole("article", { name: "動画 sm4" });
      const dialog = vault.getByRole("dialog");
      yield* steps([
        importedLast(vault),
        shown(vault, GONE),
        press(tile, "リストに追加"),
        act(() => dialog.getByRole("textbox").fill(VIEW_NAME)),
        act(() => vault.keyboard.press("Enter")),
        shown(vault, `「${VIEW_NAME}」を作り、1 本を追加しました`),
        settle,
        act(() => vault.context().unroute(DELETED.path)),
        importedLast(vault),
        choose(vault, VIEW_NAME),
      ]);
      const text = yield* act(() => tile.textContent());
      const matched = yield* matchedCount(vault, "1");

      expect(text).not.toContain(GONE);
      expect(text).toContain("2007-03-05");
      expect(matched).toBe("1");
    }),
  );
});
