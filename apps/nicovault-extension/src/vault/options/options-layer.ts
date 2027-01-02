import { Layer } from "effect";

import { aiSettingsLayer } from "#/vault/options/ai-settings/index.ts";

import { exportVaultLayer } from "./export-vault.ts";
import { followMylistLayer } from "./follow-mylist.ts";
import { restoreVaultLayer } from "./restore-vault.ts";
import { watchAiStatusLayer } from "./watch-ai-status.ts";
import { watchFollowingLayer } from "./watch-following.ts";

/**
 * @hime5 extension.options-layer.options-layer
 * @stability experimental
 */
export const optionsLayer = Layer.mergeAll(
  aiSettingsLayer,
  exportVaultLayer,
  followMylistLayer,
  restoreVaultLayer,
  watchAiStatusLayer,
  watchFollowingLayer,
);
