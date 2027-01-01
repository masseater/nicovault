import { VaultSnapshot } from "@nicovault/schema";
import { VaultDb, snapshotsOf } from "@nicovault/storage";
import { Effect, Stream } from "effect";
import { Query } from "effect/ui";

/** @stability experimental */
export class WatchVault extends Query.StreamService<WatchVault>()("nicovault/WatchVault", {
  success: VaultSnapshot,
}) {}

/**
 * @hime5 extension.watch-vault.watch-vault-layer
 * @stability experimental
 */
export const watchVaultLayer = WatchVault.toLayer(
  VaultDb.pipe(
    Effect.map(
      (database) => (): Stream.Stream<typeof VaultSnapshot.Type> =>
        snapshotsOf(database).pipe(Stream.orDie),
    ),
  ),
);
