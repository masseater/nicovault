import { Layer } from "effect";

import { aiSettingsLayer } from "#/vault/ai-settings/index.ts";
import { backupLayer } from "#/vault/backup/index.ts";
import { followingLayer } from "#/vault/following/index.ts";

/**
 * @hime5 extension.options-layer.options-layer
 * @stability experimental
 */
export const optionsLayer = Layer.mergeAll(aiSettingsLayer, backupLayer, followingLayer);
