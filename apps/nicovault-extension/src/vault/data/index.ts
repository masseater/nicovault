import { Layer } from "effect";

import { watchAiStatusLayer } from "./watch-ai-status.ts";
import { watchFollowingLayer } from "./watch-following.ts";
import { watchVaultLayer } from "./watch-vault.ts";

export { importRequests } from "./import-requests.ts";
export { WatchAiStatus } from "./watch-ai-status.ts";
export { WatchFollowing } from "./watch-following.ts";
export { WatchVault } from "./watch-vault.ts";

/**
 * @hime5 extension.data.data-layer
 * @stability experimental
 */
export const dataLayer = Layer.mergeAll(watchAiStatusLayer, watchFollowingLayer, watchVaultLayer);
export { ALL_VIDEOS_ID, evaluated, isJudged, isManual, isPutIn, planned } from "./derive.ts";
export type { Evaluated, Snapshot, View, ViewEntry } from "./derive.ts";
