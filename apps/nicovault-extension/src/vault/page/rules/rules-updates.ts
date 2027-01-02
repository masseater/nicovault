import { MATCHED } from "@nicovault/schema";

import { VaultPageDef } from "#/vault/page/session/index.ts";

import { judgmentUpdates } from "./judging/index.ts";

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
