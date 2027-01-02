import { Layer } from "effect";

import { playVideosLayer } from "./play-videos.ts";
import { watchPlaysLayer } from "./watch-plays.ts";

/**
 * @hime5 extension.playing-layer.playing-layer
 * @stability experimental
 */
export const playingLayer = Layer.mergeAll(playVideosLayer, watchPlaysLayer);
