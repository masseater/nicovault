import { Layer } from "effect";

import { watchVaultLayer } from "#/vault/catalog/index.ts";
import { folderLayer } from "#/vault/folder/index.ts";
import { importingLayer } from "#/vault/importing/index.ts";
import { listsLayer } from "#/vault/lists/index.ts";
import { noticesLayer } from "#/vault/notices/index.ts";
import { optionsLayer } from "#/vault/options/index.ts";
import { playingLayer } from "#/vault/playing/index.ts";
import { rulesLayer } from "#/vault/rules/index.ts";

/**
 * @hime5 extension.features-layer.features-layer
 * @stability experimental
 */
export const featuresLayer = Layer.mergeAll(
  folderLayer,
  importingLayer,
  listsLayer,
  noticesLayer,
  optionsLayer,
  playingLayer,
  rulesLayer,
  watchVaultLayer,
);
