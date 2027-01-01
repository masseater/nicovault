import { Html } from "effect/ui/html";

import {
  WatchAiStatus,
  WatchFollowing,
  WatchImport,
  WatchPlays,
  WatchVault,
} from "#/vault/data/index.ts";
import { PageMessage, PageModel } from "#/vault/state/index.ts";

/**
 * @hime5 extension.page-def.vault-page-def
 * @stability experimental
 */
export const VaultPageDef = Html.component({
  name: "VaultPage",
  model: PageModel,
  message: PageMessage,
  queries: {
    vault: { query: WatchVault, args: () => ({}) },
    following: { query: WatchFollowing, args: () => ({}) },
    imported: { query: WatchImport, args: () => ({}) },
    plays: { query: WatchPlays, args: () => ({}) },
    status: { query: WatchAiStatus, args: () => ({}) },
  },
});
