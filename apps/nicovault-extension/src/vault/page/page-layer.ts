import { Layer } from "effect";

import { watchVaultLayer } from "#/vault/catalog/index.ts";
import { importingLayer } from "#/vault/importing/index.ts";
import { runJudgmentLayer } from "#/vault/judging/index.ts";
import { listsLayer } from "#/vault/lists/index.ts";
import { expireNoticeLayer } from "#/vault/notices/index.ts";
import { optionsLayer } from "#/vault/options/index.ts";
import { playingLayer } from "#/vault/playing/index.ts";
import { changePredicateLayer } from "#/vault/predicates/index.ts";

/**
 * @hime5 extension.page-layer.page-layer
 * @stability experimental
 */
export const pageLayer = Layer.mergeAll(
  changePredicateLayer,
  expireNoticeLayer,
  importingLayer,
  listsLayer,
  optionsLayer,
  playingLayer,
  runJudgmentLayer,
  watchVaultLayer,
);
