import { Layer } from "effect";

import { controlImportLayer } from "./control-import.ts";
import { playVideosLayer } from "./play-videos.ts";

export { ControlImport } from "./control-import.ts";
export { PlayVideos } from "./play-videos.ts";

/**
 * @hime5 extension.background.background-layer
 * @stability experimental
 */
export const backgroundLayer = Layer.mergeAll(controlImportLayer, playVideosLayer);
