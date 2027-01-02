import { VaultSnapshot } from "@nicovault/schema";
import { Query } from "effect/ui";

/** @stability experimental */
export class WatchVault extends Query.StreamService<WatchVault>()("nicovault/WatchVault", {
  success: VaultSnapshot,
}) {}
