import { layer } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { expect } from "vite-plus/test";

import { Extension, act, allowedExtension } from "./extension.fixture.ts";
import {
  TOKEN,
  VIEW_NAME,
  choose,
  exported,
  judgedView,
  matchedCount,
  press,
  restore,
  settle,
  shown,
  steps,
  storesIn,
} from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.judgment.sample */
const SAMPLE = 5;

/** @hime5 extension.e2e.judgment.finished */
const FINISHED = 3;

/** @hime5 extension.e2e.judgment.sample-button */
const SAMPLE_BUTTON = "5 本で試す";

layer(allowedExtension, { buildPerTest: true, excludeTestServices: true })("judgment", (it) => {
  it.effect(
    "sends nothing while views, switches and thresholds change",
    Effect.fn(function* untouched() {
      const { asked } = yield* Extension;
      const page = yield* judgedView;
      const slider = page.getByRole("slider").first();
      yield* steps([
        choose(page, "すべての動画"),
        choose(page, VIEW_NAME),
        act(() => page.locator(".rules-open").click()),
        act(() => slider.press("ArrowLeft")),
        settle,
      ]);
      const sent = yield* Ref.get(asked);

      expect(sent).toStrictEqual([]);
    }),
  );

  it.effect(
    "judges exactly five videos as a sample and shows them at once",
    Effect.fn(function* sampled() {
      const { asked } = yield* Extension;
      const page = yield* judgedView;
      yield* steps([
        press(page, SAMPLE_BUTTON),
        shown(page, "AI がまだ見ていない動画 15 本"),
        settle,
      ]);
      const sent = yield* Ref.get(asked);
      const matched = yield* matchedCount(page, String(SAMPLE));

      expect(new Set(sent).size).toBe(SAMPLE);
      expect(sent).toHaveLength(SAMPLE);
      expect(matched).toBe(String(SAMPLE));
    }),
  );
});

layer(allowedExtension, { buildPerTest: true, excludeTestServices: true })("verdicts", (it) => {
  it.effect(
    "keeps the finished verdicts and sends nothing more after an abort",
    Effect.fn(function* aborted() {
      const { answerable, asked } = yield* Extension;
      const page = yield* judgedView;
      yield* Ref.set(answerable, FINISHED);
      yield* steps([
        press(page, "20 本を AI に確認してもらう"),
        shown(page, "3 / 20"),
        press(page, "中断"),
      ]);
      const stopped = yield* Ref.get(asked);
      yield* steps([settle, act(() => page.reload()), choose(page, VIEW_NAME)]);
      const sent = yield* Ref.get(asked);
      const matched = yield* matchedCount(page, String(FINISHED));

      expect(sent).toStrictEqual(stopped);
      expect(matched).toBe(String(FINISHED));
    }),
  );

  it.effect(
    "writes a backup without keys that restores every store",
    Effect.fn(function* restored() {
      const page = yield* judgedView;
      yield* steps([press(page, SAMPLE_BUTTON), shown(page, "AI がまだ見ていない動画 15 本")]);
      const first = yield* exported(page);
      yield* choose(page, "すべての動画");
      const removal = page.getByRole("article", { name: "動画 20", exact: true });
      yield* steps([
        press(removal, "NicoVault から削除"),
        act(() => removal.waitFor({ state: "detached" })),
        restore(page, first),
        act(() => removal.waitFor()),
      ]);
      const second = yield* exported(page);
      const [before, after] = yield* Effect.all([storesIn(first), storesIn(second)], {
        concurrency: 1,
      });

      expect(first).not.toContain(TOKEN);
      expect(after).toStrictEqual(before);
    }),
  );
});
