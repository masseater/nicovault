import { addingUpdates } from "./adding-updates.ts";
import { arrangingUpdates } from "./arranging/index.ts";
import { selectionUpdates } from "./selection/index.ts";
import { viewUpdates } from "./view-updates.ts";

/**
 * @hime5 extension.list-updates.list-updates
 * @stability experimental
 */
export const listUpdates = {
  ...addingUpdates,
  ...arrangingUpdates,
  ...selectionUpdates,
  ...viewUpdates,
};
