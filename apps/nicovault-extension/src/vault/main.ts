import { extensionAreaLayer, vaultDbLayer } from "@nicovault/storage";
import { Effect, Layer } from "effect";
import { Digest } from "effect/crypto";
import { BrowserHost } from "effect/ui/html";

import { permissionGateLayer } from "#/judge/index.ts";
import { niconicoLayer } from "#/niconico/index.ts";
import { VaultPage } from "#/vault/page/index.ts";

import { commandsLayer } from "./commands/index.ts";
import { dataLayer } from "./data/index.ts";
import { dialogsLayer } from "./dialogs/index.ts";

/** @hime5 extension.main.platform-layer */
const platformLayer = Layer.mergeAll(
  vaultDbLayer,
  extensionAreaLayer,
  permissionGateLayer,
  niconicoLayer,
  Digest.layerWebCrypto,
);

/** @hime5 extension.main.app-layer */
const appLayer = Layer.mergeAll(commandsLayer, dataLayer, dialogsLayer).pipe(
  Layer.provide(platformLayer),
);

Layer.suspend(() => BrowserHost.mount(VaultPage, {}, document.body)).pipe(
  Layer.provide(appLayer),
  Layer.launch,
  Effect.runFork,
);
