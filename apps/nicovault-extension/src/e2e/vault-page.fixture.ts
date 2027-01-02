import { Buffer } from "node:buffer";

import { sampleVideo } from "@nicovault/sorting/samples";
import { Array as Arr, Effect, Schema, String as Str, pipe } from "effect";
import type { Locator, Page } from "playwright";

import { act, openVault } from "./extension.fixture.ts";

/** @hime5 extension.e2e.lowest-id */
const LOWEST_ID = 1;

/** @hime5 extension.e2e.pool-size */
const POOL_SIZE = 20;

/** @hime5 extension.e2e.token */
export const TOKEN = "never-export-this-token";

/** @hime5 extension.e2e.view-name */
export const VIEW_NAME = "新しいリスト";

/** @hime5 extension.e2e.backup-text */
const BackupText = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));

/** @hime5 extension.e2e.in-order */
const IN_ORDER = { concurrency: 1, discard: true } as const;

/** @hime5 extension.e2e.pool */
const POOL = {
  formatVersion: 1,
  exportedAt: 0,
  predicates: [],
  views: [],
  verdicts: [],
  overrides: [],
  videos: pipe(
    Arr.range(LOWEST_ID, POOL_SIZE),
    Arr.map((number) =>
      sampleVideo({
        videoId: `sm${String(number)}`,
        title: `動画 ${String(number)}`,
        savedAt: number,
        thumbnailUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      }),
    ),
  ),
};

/** @hime5 extension.e2e.catch-up */
const CATCH_UP_MS = 8000;

/** @hime5 extension.e2e.settle */
export const settle = Effect.sleep("700 millis");

export const steps = (all: readonly Effect.Effect<unknown>[]): Effect.Effect<void> =>
  Effect.all(all, IN_ORDER);

export const press = (within: Page | Locator, name: string): Effect.Effect<void> =>
  act(() => within.getByRole("button", { name, exact: true }).click());

export const choose = (page: Page, view: string): Effect.Effect<void> =>
  act(() => page.locator(".view-button", { hasText: view }).click());

export const shown = (page: Page, text: string): Effect.Effect<void> =>
  act(() => page.getByText(text, { exact: true }).first().waitFor());

const fill = (page: Page, label: string, text: string): Effect.Effect<void> =>
  act(() => page.getByLabel(label, { exact: true }).fill(text));

export const matchedCount = Effect.fn(function* matchedCount(page: Page, wanted: string) {
  const count = page.locator(".list-header .count").first();
  const reached = count.filter({ hasText: new RegExp(`^${wanted}$`, "u") });
  yield* Effect.tryPromise({
    try: () => reached.waitFor({ timeout: CATCH_UP_MS }),
    catch: () => "late" as const,
  }).pipe(Effect.ignore);
  const text = yield* act(() => count.textContent());
  return String(text);
});

const closed = (page: Page): Effect.Effect<void> => act(() => page.keyboard.press("Escape"));

export const restore = (page: Page, text: string): Effect.Effect<void> =>
  steps([
    press(page, "設定"),
    act(() =>
      page.locator("input[type=file]").setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(text),
      }),
    ),
    act(() => page.getByText("件の動画を読み込みました").waitFor()),
    closed(page),
  ]);

export const exported = Effect.fn(function* exported(page: Page) {
  yield* press(page, "設定");
  const [download] = yield* Effect.all(
    [act(() => page.waitForEvent("download")), press(page, "JSON に書き出す")],
    { concurrency: "unbounded" },
  );
  yield* closed(page);
  const stream = yield* act(() => download.createReadStream());
  const chunks: readonly unknown[] = yield* act(() => stream.toArray());
  return pipe(chunks, Arr.map(String), Arr.join(Str.empty));
});

export const storesIn = Effect.fn(function* storesIn(text: string) {
  const { exportedAt: _at, ...stores } = yield* Schema.decodeEffect(BackupText)(text);
  return stores;
});

/** @hime5 extension.e2e.following-mylist */
export const followingMylist = Effect.gen(function* followingMylist() {
  const page = yield* openVault();
  yield* steps([
    press(page, "設定"),
    act(() => page.getByRole("switch", { name: "マイリストにも登録" }).click()),
    settle,
    act(() => page.close()),
  ]);
});

/** @hime5 extension.e2e.filled-vault */
export const filledVault = Effect.gen(function* filledVault() {
  const page = yield* openVault();
  const text = yield* Schema.encodeEffect(BackupText)(POOL);
  yield* steps([restore(page, text), choose(page, "すべての動画")]);
  return page;
});

/** @hime5 extension.e2e.judged-view */
export const judgedView = Effect.gen(function* judgedView() {
  const page = yield* filledVault;
  yield* steps([
    press(page, "設定"),
    press(page, "AI 設定"),
    fill(page, "アカウント ID", "0123456789abcdef0123456789abcdef"),
    fill(page, "API トークン", TOKEN),
    press(page, "保存して通信を許可"),
    press(page, "新しいリスト"),
    press(page, "自動で追加"),
    press(page, "＋ AI に見分けてもらう"),
    fill(page, "名前", "BGM 適性"),
    fill(page, "問い", "作業中に流しても気が散らない音楽か"),
    press(page, "追加"),
    shown(page, "AI がまだ見ていない動画 20 本"),
  ]);
  return page;
});
