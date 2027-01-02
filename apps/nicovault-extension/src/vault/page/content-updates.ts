import { gridUpdates } from "#/vault/grid/index.ts";
import { homeUpdates } from "#/vault/home/index.ts";
import { addingUpdates, listUpdates } from "#/vault/lists/index.ts";
import { rulesUpdates } from "#/vault/rules/index.ts";
import { searchUpdates } from "#/vault/searching/index.ts";

/**
 * @hime5 extension.content-updates.content-updates
 * @stability experimental
 */
export const contentUpdates = {
  ...addingUpdates,
  ...gridUpdates,
  ...homeUpdates,
  ...listUpdates,
  ...rulesUpdates,
  ...searchUpdates,
};
