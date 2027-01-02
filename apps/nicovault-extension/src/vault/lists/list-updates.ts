import { addingUpdates } from "./adding-updates.ts";
import { selectionUpdates } from "./selection-updates.ts";
import { viewUpdates } from "./view-updates.ts";

/**
 * @hime5 extension.list-updates.list-updates
 * @stability experimental
 */
export const listUpdates = { ...addingUpdates, ...selectionUpdates, ...viewUpdates };
