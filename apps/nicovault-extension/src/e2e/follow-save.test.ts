import { layer } from "@effect/vitest";
import { DateTime, Effect } from "effect";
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
import { likedItem, openNiconico } from "./niconico.fixture.ts";
import { pressed } from "./pressed.fixture.ts";
import {
  VIEW_NAME,
  choose,
  followingMylist,
  matchedCount,
  press,
  settle,
  shown,
  steps,
} from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.follow-save.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.follow-save.bad-request */
const BAD_REQUEST = 400;

/** @hime5 extension.e2e.follow-save.nothing */
const NOTHING = 0;

/** @hime5 extension.e2e.follow-save.settings */
const SETTINGS = "description=&isPublic=false&defaultSortKey=addedAt&defaultSortOrder=desc";

const withFullMylist = Effect.fn(function* withFullMylist(page: Page) {
  const own = { id: 20, name: "NicoVault", itemsCount: 500 };
  const held = [{ itemId: 77, watchId: "sm9" }];
  yield* answering(page, {
    path: "/mylists",
    status: OK,
    json: { data: { mylistId: 30, mylists: [own] } },
  });
  yield* answering(page, {
    path: "/mylists/20/items?itemId=*",
    status: BAD_REQUEST,
    json: { meta: { errorCode: "REACHED_LIMIT_BY_MYLIST" } },
  });
  yield* answering(page, {
    path: "/mylists/20?*",
    status: OK,
    json: { data: { mylist: { items: held, hasNext: false } } },
  });
});

layer(shippedExtension, FRESH)("a save on Niconico", (it) => {
  it.effect(
    "makes a private mylist of its own and registers the video there",
    Effect.fn(function* registered() {
      yield* followingMylist;
      const page = yield* openNiconico("/watch/sm9");
      const writes = writesFrom(page);
      yield* saved(page);
      yield* reached(writes, WRITES.two);

      expect(writes).toStrictEqual([
        `POST /v1/users/me/mylists name=NicoVault&${SETTINGS}`,
        "POST /v1/users/me/mylists/30/items?itemId=sm9",
      ]);
    }),
  );

  it.effect(
    "goes on in a second mylist when the first is full and leaves it on removal",
    Effect.fn(function* overflowed() {
      yield* followingMylist;
      const page = yield* openNiconico("/watch/sm9");
      yield* withFullMylist(page);
      const writes = writesFrom(page);
      yield* saved(page);
      yield* steps([
        act(() => page.locator(WATCH_BUTTON).click()),
        pressed(page, WATCH_BUTTON, false),
        settle,
      ]);
      yield* reached(writes, WRITES.four);

      expect(writes).toStrictEqual([
        "POST /v1/users/me/mylists/20/items?itemId=sm9",
        `POST /v1/users/me/mylists name=NicoVault+2&${SETTINGS}`,
        "POST /v1/users/me/mylists/30/items?itemId=sm9",
        "DELETE /v1/users/me/mylists/20/items?itemIds=77",
      ]);
    }),
  );
});

layer(shippedExtension, FRESH)("a save that no mylist follows", (it) => {
  it.effect(
    "sends nothing to Niconico until the switch is on",
    Effect.fn(function* unfollowed() {
      const page = yield* openNiconico("/watch/sm9");
      const writes = writesFrom(page);
      yield* steps([
        saved(page),
        settle,
        act(() => page.locator(WATCH_BUTTON).click()),
        pressed(page, WATCH_BUTTON, false),
        settle,
      ]);
      const atFirst = [...writes];
      yield* followingMylist;
      yield* steps([saved(page), reached(writes, WRITES.two)]);

      expect(atFirst).toStrictEqual([]);
      expect(writes).toHaveLength(WRITES.two);
    }),
  );
});

layer(shippedExtension, FRESH)("the panel after a save", (it) => {
  it.effect(
    "offers the lists and puts the video in the one that is pressed",
    Effect.fn(function* offered() {
      const vault = yield* openVault();
      yield* steps([press(vault, "新しいリスト"), settle]);
      const page = yield* openNiconico("/watch/sm9");
      yield* saved(page);
      const chip = page.getByRole("button", { name: VIEW_NAME });
      yield* steps([
        act(() => chip.click()),
        act(() => page.locator('.nicovault-view[aria-pressed="true"]').waitFor()),
        act(() => vault.bringToFront()),
        choose(vault, VIEW_NAME),
        shown(vault, "動画 sm9"),
      ]);
      const matched = yield* matchedCount(vault, "1");

      expect(matched).toBe("1");
    }),
  );
});

layer(shippedExtension, FRESH)("the field after a save", (it) => {
  it.effect(
    "makes a list with the video in it and leaves with the save",
    Effect.fn(function* made() {
      const page = yield* openNiconico("/watch/sm9");
      const field = page.getByRole("textbox", { name: "リストを探す、新しく作る" });
      yield* steps([
        saved(page),
        act(() => field.fill("懐かしい")),
        act(() => field.press("Enter")),
        act(() => page.locator('.nicovault-view[aria-pressed="true"]').waitFor()),
      ]);
      const vault = yield* openVault();
      yield* steps([choose(vault, "懐かしい"), shown(vault, "動画 sm9")]);
      yield* steps([
        act(() => page.bringToFront()),
        act(() => page.locator(WATCH_BUTTON).click()),
        pressed(page, WATCH_BUTTON, false),
        act(() => field.waitFor({ state: "detached" })),
      ]);
    }),
  );
});

layer(shippedExtension, FRESH)("a like on Niconico", (it) => {
  it.effect(
    "joins the vault without a word and without a mylist",
    Effect.fn(function* joined() {
      const page = yield* openNiconico("/watch/sm9");
      const now = yield* DateTime.now;
      const items = [likedItem("sm9", DateTime.formatIso(now))];
      const summary = { hasNext: false, canGetNextPage: false };
      yield* answering(page, { path: "/likes?*", status: OK, json: { data: { items, summary } } });
      const writes = writesFrom(page);
      yield* steps([
        press(page, "いいね！"),
        pressed(page, WATCH_BUTTON, true),
        settle,
        reached(writes, WRITES.one),
      ]);
      const pickers = yield* act(() => page.locator(".nicovault-picker").count());

      expect(pickers).toBe(NOTHING);
      expect(writes).toStrictEqual(["POST /v1/users/me/likes/items?videoId=sm9"]);
    }),
  );

  it.effect(
    "that is taken back at once leaves the vault alone",
    Effect.fn(function* takenBack() {
      const page = yield* openNiconico("/watch/sm9");
      yield* steps([
        answering(page, {
          path: "/likes?*",
          status: OK,
          json: { data: { items: [], summary: { hasNext: false, canGetNextPage: false } } },
        }),
        press(page, "いいね！"),
        settle,
        pressed(page, WATCH_BUTTON, false),
      ]);
    }),
  );
});
