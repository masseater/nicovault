import { Layer } from "effect";

import { watchAiStatusLayer } from "./watch-ai-status.ts";
import { watchFollowingLayer } from "./watch-following.ts";
import { watchImportLayer } from "./watch-import.ts";
import { watchPlaysLayer } from "./watch-plays.ts";
import { watchVaultLayer } from "./watch-vault.ts";

export { importRequests } from "./import-requests.ts";
export { WatchAiStatus } from "./watch-ai-status.ts";
export { WatchFollowing } from "./watch-following.ts";
export { WatchImport } from "./watch-import.ts";
export { WatchPlays } from "./watch-plays.ts";
export type { Plays } from "./watch-plays.ts";
export { WatchVault } from "./watch-vault.ts";

/**
 * @hime5 extension.data.data-layer
 * @stability experimental
 */
export const dataLayer = Layer.mergeAll(
  watchAiStatusLayer,
  watchFollowingLayer,
  watchImportLayer,
  watchPlaysLayer,
  watchVaultLayer,
);
export { ALL_VIDEOS_ID, evaluated, isJudged, isManual, planned, putInCount } from "./derive.ts";
export { searched } from "./search.ts";
export type { Evaluated, Snapshot, View, ViewEntry } from "./derive.ts";
