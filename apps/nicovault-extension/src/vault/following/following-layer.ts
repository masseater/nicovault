import { Layer } from "effect";

import { followMylistLayer } from "./follow-mylist.ts";
import { watchFollowingLayer } from "./watch-following.ts";

/**
 * @hime5 extension.following-layer.following-layer
 * @stability experimental
 */
export const followingLayer = Layer.mergeAll(followMylistLayer, watchFollowingLayer);
