import { layer } from "@effect/vitest";
import { Array as Arr, DateTime, Effect, String as Str, pipe } from "effect";
import type { Page, Request } from "playwright";
import { expect } from "vite-plus/test";

import { act, openVault, shippedExtension } from "./extension.fixture.ts";
import { likedItem, openNiconico, pressed } from "./niconico.fixture.ts";
import {
  VIEW_NAME,
  choose,
  matchedCount,
  press,
  settle,
  shown,
  steps,
} from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.follow-save.fresh */
const FRESH = { buildPerTest: true, excludeTestServices: true } as const;

/** @hime5 extension.e2e.follow-save.watch-button */
const WATCH_BUTTON = ".nicovault-watch";

/** @hime5 extension.e2e.follow-save.api */
const API = "https://nvapi.nicovideo.jp/v1/users/me";

/** @hime5 extension.e2e.follow-save.ok */
const OK = 200;

/** @hime5 extension.e2e.follow-save.bad-request */
const BAD_REQUEST = 400;

/** @hime5 extension.e2e.follow-save.unauthorized */
const UNAUTHORIZED = 401;

/** @hime5 extension.e2e.follow-save.nothing */
const NOTHING = 0;

/** @hime5 extension.e2e.follow-save.settings */
const SETTINGS = "description=&isPublic=false&defaultSortKey=addedAt&defaultSortOrder=desc";

const isWrite = (request: Request): boolean =>
  request.method() !== "GET" && pipe(request.url(), Str.startsWith(API));

const written = (request: Request): string => {
  const { pathname, search } = new URL(request.url());
  return pipe(
    [request.method(), `${pathname}${search}`, request.postData() ?? ""],
    Arr.filter(Str.isNonEmpty),
    Arr.join(" "),
  );
};

const writesFrom = (page: Page): readonly string[] => {
  const seen = Arr.empty<string>();
  page.on("request", (request) => {
    if (isWrite(request)) {
      seen.push(written(request));
    }
  });
  return seen;
};

const saved = (page: Page): Effect.Effect<void> =>
  steps([act(() => page.locator(WATCH_BUTTON).click()), pressed(page, WATCH_BUTTON, true), settle]);

const answering = (
  page: Page,
  { json, path, status }: Readonly<{ path: string; status: number; json: unknown }>,
): Effect.Effect<unknown> =>
  act(() => page.context().route(`${API}${path}`, (route) => route.fulfill({ status, json })));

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
      const page = yield* openNiconico("/watch/sm9");
      const writes = writesFrom(page);
      yield* saved(page);

      expect(writes).toStrictEqual([
        `POST /v1/users/me/mylists name=NicoVault&${SETTINGS}`,
        "POST /v1/users/me/mylists/30/items?itemId=sm9",
      ]);
    }),
  );

  it.effect(
    "goes on in a second mylist when the first is full and leaves it on removal",
    Effect.fn(function* overflowed() {
      const page = yield* openNiconico("/watch/sm9");
      yield* withFullMylist(page);
      const writes = writesFrom(page);
      yield* saved(page);
      yield* steps([
        act(() => page.locator(WATCH_BUTTON).click()),
        pressed(page, WATCH_BUTTON, false),
        settle,
      ]);

      expect(writes).toStrictEqual([
        "POST /v1/users/me/mylists/20/items?itemId=sm9",
        `POST /v1/users/me/mylists name=NicoVault+2&${SETTINGS}`,
        "POST /v1/users/me/mylists/30/items?itemId=sm9",
        "DELETE /v1/users/me/mylists/20/items?itemIds=77",
      ]);
    }),
  );
});

layer(shippedExtension, FRESH)("the panel after a save", (it) => {
  it.effect(
    "stays in the vault and says so when Niconico refuses",
    Effect.fn(function* refused() {
      const page = yield* openNiconico("/watch/sm9");
      yield* answering(page, {
        path: "/mylists",
        status: UNAUTHORIZED,
        json: { meta: { errorCode: "UNAUTHORIZED" } },
      });
      yield* saved(page);
      const note = yield* act(() => page.getByRole("alert").textContent());

      expect(note).toContain("ニコニコのマイリストは変更できませんでした");
    }),
  );

  it.effect(
    "offers the views and puts the video in the one that is pressed",
    Effect.fn(function* offered() {
      const vault = yield* openVault();
      yield* steps([press(vault, "ビューを作る"), settle]);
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
      const matched = yield* matchedCount(vault);

      expect(matched).toBe("1");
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
      yield* steps([press(page, "いいね！"), pressed(page, WATCH_BUTTON, true), settle]);
      const pickers = yield* act(() => page.locator(".nicovault-picker").count());

      expect(pickers).toBe(NOTHING);
      expect(writes).toStrictEqual(["POST /v1/users/me/likes/items?videoId=sm9"]);
    }),
  );
});
