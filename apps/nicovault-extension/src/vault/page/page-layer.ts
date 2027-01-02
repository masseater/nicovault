import { Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { featuresLayer } from "./features-layer.ts";
import { VaultPage } from "./vault-page.ts";

/**
 * @hime5 extension.page-layer.page-layer
 * @stability experimental
 */
export const vaultPageLayer = Layer.suspend(() =>
  BrowserHost.mount(VaultPage, {}, document.body),
).pipe(Layer.provide(featuresLayer));
