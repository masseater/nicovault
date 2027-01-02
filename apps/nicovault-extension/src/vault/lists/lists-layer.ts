import { Layer } from "effect";

import { changeVaultLayer } from "./change-vault.ts";
import { saveDraftLayer } from "./save-draft.ts";

/**
 * @hime5 extension.lists-layer.lists-layer
 * @stability experimental
 */
export const listsLayer = Layer.mergeAll(changeVaultLayer, saveDraftLayer);
