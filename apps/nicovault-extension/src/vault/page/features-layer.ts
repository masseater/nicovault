import { Layer } from "effect";

import { watchVaultLayer } from "./catalog/index.ts";
import { folderLayer } from "./folder/index.ts";
import { importingLayer } from "./importing/index.ts";
import { listsLayer } from "./lists/index.ts";
import { noticesLayer } from "./notices/index.ts";
import { optionsLayer } from "./options/index.ts";
import { playingLayer } from "./playing/index.ts";
import { rulesLayer } from "./rules/index.ts";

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
