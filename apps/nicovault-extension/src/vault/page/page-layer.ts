import { Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { watchVaultLayer } from "#/vault/catalog/index.ts";
import { importingLayer } from "#/vault/importing/index.ts";
import { listsLayer } from "#/vault/lists/index.ts";
import { noticesLayer } from "#/vault/notices/index.ts";
import { optionsLayer } from "#/vault/options/index.ts";
import { playingLayer } from "#/vault/playing/index.ts";
import { rulesLayer } from "#/vault/rules/index.ts";

import { VaultPage } from "./vault-page.ts";

/** @hime5 extension.page-layer.features-layer */
const featuresLayer = Layer.mergeAll(
  importingLayer,
  listsLayer,
  noticesLayer,
  optionsLayer,
  playingLayer,
  rulesLayer,
  watchVaultLayer,
);

/**
 * @hime5 extension.page-layer.page-layer
 * @stability experimental
 */
export const vaultPageLayer = Layer.suspend(() =>
  BrowserHost.mount(VaultPage, {}, document.body),
).pipe(Layer.provide(featuresLayer));
