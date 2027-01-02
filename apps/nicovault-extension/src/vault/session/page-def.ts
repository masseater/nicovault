import { Html } from "effect/ui/html";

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
    plays: { query: WatchPlays, args: () => ({}) },
  },
});
