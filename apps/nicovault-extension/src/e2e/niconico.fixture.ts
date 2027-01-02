import { Array as Arr, Effect, Match, Option, String as Str, pipe } from "effect";
import type { BrowserContext, Page, Route } from "playwright";

import { Extension, act } from "./extension.fixture.ts";

/** @hime5 extension.e2e.niconico-hosts */
const NICONICO: ReadonlySet<string> = new Set(["www.nicovideo.jp", "nvapi.nicovideo.jp"]);

/** @hime5 extension.e2e.watch-page */
export const WATCH_PAGE = `<!doctype html><title>watch</title>
<header class="nico-CommonHeaderRoot"><div>niconico</div><div>ログイン</div></header>
<div><div data-element-area="video_information" data-element-name="follow"><button>フォロー</button></div></div>
<button onclick="fetch('https://nvapi.nicovideo.jp/v1/users/me/likes/items?videoId=sm9', { method: 'POST' })">いいね！</button>
<button data-element-name="mylist" onclick="document.title = 'native'">マイリスト</button>`;

/** @hime5 extension.e2e.list-page */
const LIST_PAGE = `<!doctype html><title>ranking</title>
<header class="nico-CommonHeaderRoot"><div>niconico</div><div>ログイン</div></header>
<a href="/watch/sm9" style="display:block;inline-size:200px"><div role="img" style="block-size:110px"></div>動画 9</a>
<a href="/watch/sm10" style="display:block;inline-size:200px"><div role="img" style="block-size:110px"></div>動画 10</a>`;

/** @hime5 extension.e2e.mylist-page */
const MYLIST_PAGE = `<!doctype html><title>mylist</title>
<header class="nico-CommonHeaderRoot"><div>niconico</div><div>ログイン</div></header>
<ul class="SubMenuLinkList MylistSideContainer-categoryList" style="inline-size:184px">
<li><a href="/my/mylist">マイリスト一覧</a></li></ul>`;

const watchPayload = (videoId: string): Readonly<{ data: Readonly<Record<string, unknown>> }> => ({
  data: {
    video: {
      id: videoId,
      title: `動画 ${videoId}`,
      description: "説明<br>https://example.com/a",
      count: { view: 1, comment: 2, mylist: 3, like: 4 },
      duration: 320,
      thumbnail: { url: "https://nicovideo.cdn.nimg.jp/thumbnails/9/9" },
      registeredAt: "2007-03-06T00:33:00+09:00",
      isDeleted: false,
    },
    tag: { items: [{ name: "陰陽師", isLocked: true }] },
    owner: { id: 4, nickname: "中の" },
    genre: { key: "game" },
  },
});

/** @hime5 extension.e2e.video */
const VIDEO = {
  registeredAt: "2024-02-13T09:54:03+09:00",
  count: { view: 1, comment: 2, mylist: 3, like: 4 },
  duration: 259,
  shortDescription: "説明",
  thumbnail: { url: "https://nicovideo.cdn.nimg.jp/thumbnails/9/9" },
};

/** @hime5 extension.e2e.list-item */
type ListItem = Readonly<{
  watchId: string;
  addedAt: string;
  status: string;
  video: typeof VIDEO &
    Readonly<{
      title: string;
      owner: Readonly<{ id: string | null; name: string | null }>;
    }>;
}>;

export const listItem = (videoId: string): ListItem => ({
  watchId: videoId,
  addedAt: "2024-02-13T09:56:10+09:00",
  status: "public",
  video: { ...VIDEO, title: `動画 ${videoId}`, owner: { id: "4", name: "中の" } },
});

/** @hime5 extension.e2e.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 extension.e2e.nobody */
const NOBODY = { ownerType: "hidden", visibility: "hidden", id: NOTHING, name: NOTHING };

export const hiddenItem = (videoId: string): ListItem => ({
  ...listItem(videoId),
  status: "hidden",
  video: { ...VIDEO, title: "非公開動画", owner: NOBODY },
});

/** @hime5 extension.e2e.liked-item */
type LikedItem = Readonly<{
  status: string;
  likedAt: string;
  thanksMessage: string | null;
  video: ListItem["video"] & Readonly<{ id: string }>;
}>;

export const likedItem = (videoId: string, likedAt: string): LikedItem => ({
  status: "public",
  likedAt,
  thanksMessage: NOTHING,
  video: { ...VIDEO, id: videoId, title: `動画 ${videoId}`, owner: { id: "4", name: "中の" } },
});

/** @hime5 extension.e2e.cut-short */
const CUT_SHORT = {
  hasNext: true,
  canGetNextPage: false,
  getNextPageNgReason: "REGULAR_USER_LIMIT_EXCEEDED",
};

/** @hime5 extension.e2e.own-lists */
const OWN_LISTS: Readonly<Record<string, unknown>> = {
  items: {},
  likes: {
    items: [
      likedItem("sm2", "2024-02-13T09:56:10+09:00"),
      likedItem("sm8", "2024-02-12T09:56:10+09:00"),
    ],
    summary: CUT_SHORT,
  },
  mylists: {
    mylistId: 30,
    mylists: [
      { id: 7, name: "作業用", itemsCount: 4 },
      { id: 8, name: "壊れた一覧", itemsCount: 1 },
      { id: 9, name: "最後の一覧", itemsCount: 1 },
    ],
  },
  "9": { mylist: { items: [listItem("sm4")], hasNext: false } },
  "7": {
    mylist: {
      items: [listItem("sm1"), listItem("sm2"), hiddenItem("zb5"), { watchId: "sm6" }],
      hasNext: false,
    },
  },
  "watch-later": { watchLater: { items: [listItem("sm2"), listItem("so3")], hasNext: false } },
};

/** @hime5 extension.e2e.html */
export const HTML = { contentType: "text/html; charset=utf-8" };

const servedFor = (path: string): NonNullable<Parameters<Route["fulfill"]>[0]> => {
  const parts = pipe(path, Str.split("/"), Arr.filter(Str.isNonEmpty));
  const first = pipe(
    parts,
    Arr.head,
    Option.getOrElse(() => ""),
  );
  const videoId = pipe(
    parts,
    Arr.last,
    Option.getOrElse(() => ""),
  );
  return Match.value(first).pipe(
    Match.when("api", () => ({ json: watchPayload(videoId) })),
    Match.when("v1", () => ({ json: { data: OWN_LISTS[videoId] } })),
    Match.when("my", () => ({ ...HTML, body: MYLIST_PAGE })),
    Match.when("watch", () => ({ ...HTML, body: WATCH_PAGE })),
    Match.when("ranking", () => ({ ...HTML, body: LIST_PAGE })),
    Match.orElse(() => ({ status: 404, body: "" })),
  );
};

/** @hime5 extension.e2e.served-niconico */
export const servedNiconico = Extension.pipe(
  Effect.flatMap(({ context }) =>
    act(() =>
      context.route(
        ({ hostname }) => NICONICO.has(hostname),
        (route) => {
          const { pathname } = new URL(route.request().url());
          return route.fulfill(servedFor(pathname));
        },
      ),
    ),
  ),
);

export const openNiconico = Effect.fn(function* openNiconico(path: string) {
  const { context } = yield* Extension;
  yield* servedNiconico;
  const page = yield* act(() => context.newPage());
  yield* act(() => page.goto(`https://www.nicovideo.jp${path}`));
  return page;
});

export const pressed = (page: Page, selector: string, isSaved: boolean): Effect.Effect<void> =>
  act(() =>
    page
      .locator(`${selector}[aria-pressed="${String(isSaved)}"]`)
      .first()
      .waitFor(),
  );

export const vaultTabs = (context: BrowserContext): readonly string[] =>
  pipe(
    context.pages(),
    Arr.map((page) => page.url()),
    Arr.filter((url) => pipe(url, Str.endsWith("/vault.html"))),
  );
