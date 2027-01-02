import { Layer } from "effect";

import { exportVaultLayer } from "./export-vault.ts";
import { restoreVaultLayer } from "./restore-vault.ts";

/**
 * @hime5 extension.backup-layer.backup-layer
 * @stability experimental
 */
export const backupLayer = Layer.mergeAll(exportVaultLayer, restoreVaultLayer);
