import { vaultLayer } from "@nicovault/storage";
import { extensionAreaLayer } from "@nicovault/storage/extension-area";
import { Layer } from "effect";

import { importRunnerLayer } from "#/background/importing/index.ts";
import { mylistFollowingLayer } from "#/mylist-following/index.ts";
import { niconicoLayer } from "#/niconico/index.ts";
import { syncedFolderLayer } from "#/synced-folder/index.ts";

import { folderKeeperLayer } from "./folder-keeper.ts";

/** @hime5 extension.worker-layer.keeping-layer */
const keepingLayer = folderKeeperLayer.pipe(
  Layer.provide(syncedFolderLayer),
  Layer.provide(mylistFollowingLayer),
);

/**
 * @hime5 extension.worker-layer.worker-layer
 * @stability unstable
 */
export const workerLayer = Layer.mergeAll(importRunnerLayer, keepingLayer).pipe(
  Layer.provide(niconicoLayer),
  Layer.provideMerge(vaultLayer),
  Layer.provideMerge(extensionAreaLayer),
);
