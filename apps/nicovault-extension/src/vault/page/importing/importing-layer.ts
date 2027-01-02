import { Layer } from "effect";

import { controlImportLayer } from "./control-import.ts";
import { readMylistsLayer } from "./read-mylists.ts";
import { refreshVaultLayer } from "./refresh-vault.ts";
import { watchImportLayer } from "./watch-import.ts";

/**
 * @hime5 extension.importing-layer.importing-layer
 * @stability experimental
 */
export const importingLayer = Layer.mergeAll(
  controlImportLayer,
  readMylistsLayer,
  refreshVaultLayer,
  watchImportLayer,
);
