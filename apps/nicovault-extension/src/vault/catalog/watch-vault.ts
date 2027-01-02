import { watchSnapshots } from "@nicovault/storage";
import { Effect, Stream } from "effect";

import { WatchVault } from "#/vault/session/index.ts";

import type { Snapshot } from "./views.ts";

/**
 * @hime5 extension.watch-vault.watch-vault-layer
 * @stability experimental
 */
export const watchVaultLayer = WatchVault.toLayer(
  watchSnapshots.pipe(
    Effect.map((snapshots) => (): Stream.Stream<Snapshot> => snapshots.pipe(Stream.orDie)),
  ),
);
