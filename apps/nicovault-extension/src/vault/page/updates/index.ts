import { backupUpdates } from "./backup-updates.ts";
import { playUpdates } from "./play-updates.ts";
import { selectionUpdates } from "./selection-updates.ts";
import { viewUpdates } from "./view-updates.ts";

export { SHORTCUTS } from "./selection-updates.ts";

/**
 * @hime5 extension.updates.page-updates
 * @stability experimental
 */
export const pageUpdates = {
  ...backupUpdates,
  ...playUpdates,
  ...selectionUpdates,
  ...viewUpdates,
};
