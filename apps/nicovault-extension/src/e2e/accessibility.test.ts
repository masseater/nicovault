import { layer } from "@effect/vitest";
import axe from "axe-core";
import type { AxeResults } from "axe-core";
import { Array as Arr, Effect, pipe } from "effect";
import type { Page } from "playwright";
import { expect } from "vite-plus/test";

import { act, allowedExtension } from "./extension.fixture.ts";
import { choose, judgedView, press, steps } from "./vault-page.fixture.ts";

const problemsOf = Effect.fn(function* problemsOf(page: Page) {
  yield* act(() => page.evaluate(axe.source));
  const { violations } = yield* act(() => page.evaluate<AxeResults>("axe.run()"));
  return pipe(
    violations,
    Arr.map(({ id, nodes }) => ({
      id,
      targets: pipe(
        nodes,
        Arr.map(({ html }) => html),
      ),
    })),
  );
});

layer(allowedExtension, { buildPerTest: true, excludeTestServices: true })("the page", (it) => {
  it.effect(
    "has no accessibility problem in the list, a view and the dialogs",
    Effect.fn(function* accessible() {
      const page = yield* judgedView;
      const view = yield* problemsOf(page);
      yield* press(page, "＋ AI で判定する条件");
      const dialog = yield* problemsOf(page);
      yield* steps([act(() => page.keyboard.press("Escape")), choose(page, "すべての動画")]);
      yield* act(() => page.emulateMedia({ colorScheme: "dark" }));
      const dark = yield* problemsOf(page);

      expect(view).toStrictEqual([]);
      expect(dialog).toStrictEqual([]);
      expect(dark).toStrictEqual([]);
    }),
  );
});
