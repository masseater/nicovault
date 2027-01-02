import type { Effect } from "effect";
import type { Page } from "playwright";

import { act } from "./extension.fixture.ts";

export const pressed = (page: Page, selector: string, isSaved: boolean): Effect.Effect<void> =>
  act(() =>
    page
      .locator(`${selector}[aria-pressed="${String(isSaved)}"]`)
      .first()
      .waitFor(),
  );
