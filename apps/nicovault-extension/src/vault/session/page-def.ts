import { Html } from "effect/ui/html";

import { WatchAiStatus } from "./ai-status-query.ts";
import { WatchFollowing } from "./following-query.ts";
import { WatchImport } from "./import-query.ts";
import { PageMessage } from "./page-message.ts";
import { PageModel } from "./page-model.ts";
import { WatchPlays } from "./plays-query.ts";
import { WatchVault } from "./vault-query.ts";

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
