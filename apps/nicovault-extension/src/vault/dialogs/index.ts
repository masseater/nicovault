import { Layer } from "effect";

import { changeAiConfigLayer } from "./change-ai-config.ts";
import { importListsLayer } from "./import-lists.ts";
import { readMylistsLayer } from "./read-mylists.ts";
import { changePredicateLayer } from "./save-predicate.ts";

export { ImportDialog } from "./import-dialog.ts";
export { PredicateDialog } from "./predicate-dialog.ts";
export { SettingsDialog } from "./settings-dialog.ts";

/**
 * @hime5 extension.dialogs.dialogs-layer
 * @stability experimental
 */
export const dialogsLayer = Layer.mergeAll(
  changeAiConfigLayer,
  importListsLayer,
  readMylistsLayer,
  changePredicateLayer,
);
