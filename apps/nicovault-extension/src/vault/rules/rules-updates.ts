import { MATCHED } from "@nicovault/schema";

import { VaultPageDef } from "#/vault/session/index.ts";

/**
 * @hime5 extension.rules-updates.rules-updates
 * @stability experimental
 */
export const rulesUpdates = {
  ToggledRules: VaultPageDef.update("ToggledRules", (step) =>
    step.evolve({ showsRules: !step.model.showsRules, tab: MATCHED }),
  ),
};
