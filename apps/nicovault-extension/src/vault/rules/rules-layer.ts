import { Layer } from "effect";

import { runJudgmentLayer } from "#/vault/rules/judging/index.ts";
import { changePredicateLayer } from "#/vault/rules/predicates/index.ts";

/**
 * @hime5 extension.rules-layer.rules-layer
 * @stability experimental
 */
export const rulesLayer = Layer.mergeAll(changePredicateLayer, runJudgmentLayer);
