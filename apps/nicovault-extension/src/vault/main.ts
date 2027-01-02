import { vaultLayer } from "@nicovault/storage";
import { extensionAreaLayer } from "@nicovault/storage/extension-area";
import { Effect, Layer } from "effect";
import { Digest } from "effect/crypto";

import { mylistFollowingLayer } from "#/mylist-following/index.ts";
import { niconicoLayer } from "#/niconico/index.ts";
import { syncedFolderLayer } from "#/synced-folder/index.ts";
import { vaultPageLayer } from "#/vault/page/index.ts";

import { judgeLayer } from "./judge/index.ts";

/** @hime5 extension.main.vault-layer */
const storeLayer = vaultLayer.pipe(Layer.provideMerge(extensionAreaLayer));

/** @hime5 extension.main.services-layer */
const servicesLayer = Layer.mergeAll(judgeLayer, syncedFolderLayer).pipe(
  Layer.provideMerge(mylistFollowingLayer),
  Layer.provideMerge(Layer.mergeAll(storeLayer, niconicoLayer, Digest.layerWebCrypto)),
);

vaultPageLayer.pipe(Layer.provide(servicesLayer), Layer.launch, Effect.runFork);
