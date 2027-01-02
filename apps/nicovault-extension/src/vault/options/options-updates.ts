import { backupUpdates } from "#/vault/backup/index.ts";
import { followingUpdates } from "#/vault/following/index.ts";

/**
 * @hime5 extension.options-updates.options-updates
 * @stability experimental
 */
export const optionsUpdates = { ...backupUpdates, ...followingUpdates };
