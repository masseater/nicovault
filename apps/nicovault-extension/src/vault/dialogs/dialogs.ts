import { Layer } from "effect";

import { changeAiConfigLayer } from "./change-ai-config.ts";
import { readMylistsLayer } from "./read-mylists.ts";
import { changePredicateLayer } from "./save-predicate.ts";

/**
 * @hime5 extension.dialogs.dialogs-layer
 * @stability experimental
 */
export const dialogsLayer = Layer.mergeAll(
  changeAiConfigLayer,
  readMylistsLayer,
  changePredicateLayer,
);
