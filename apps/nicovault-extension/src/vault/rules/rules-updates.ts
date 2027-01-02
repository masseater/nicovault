import { MATCHED } from "@nicovault/schema";

import { judgmentUpdates } from "#/vault/rules/judging/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

/**
 * @hime5 extension.rules-updates.rules-updates
 * @stability experimental
 */
export const rulesUpdates = {
  ...judgmentUpdates,
  ToggledRules: VaultPageDef.update("ToggledRules", (step) =>
    step.evolve({ showsRules: !step.model.showsRules, tab: MATCHED }),
  ),
};
