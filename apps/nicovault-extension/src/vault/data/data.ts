import { Layer } from "effect";

import { watchAiStatusLayer } from "./watch-ai-status.ts";
import { watchFollowingLayer } from "./watch-following.ts";
import { watchImportLayer } from "./watch-import.ts";
import { watchPlaysLayer } from "./watch-plays.ts";
import { watchVaultLayer } from "./watch-vault.ts";

/**
 * @hime5 extension.data.data-layer
 * @stability experimental
 */
export const dataLayer = Layer.mergeAll(
  watchAiStatusLayer,
  watchFollowingLayer,
  watchImportLayer,
  watchPlaysLayer,
  watchVaultLayer,
);
