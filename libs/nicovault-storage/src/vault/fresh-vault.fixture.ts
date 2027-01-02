import { Layer } from "effect";

import { freshOrigin } from "#/samples/index.ts";
import { vaultDbLayer } from "#/vault-db/index.ts";

import { vaultLayer } from "./vault-layer.ts";

/** @hime5 storage.fresh-vault-fixture.fresh-vault */
export const freshVault = Layer.merge(vaultLayer, vaultDbLayer).pipe(
  Layer.provideMerge(freshOrigin),
);
