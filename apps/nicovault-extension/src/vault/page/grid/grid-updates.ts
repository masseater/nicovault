import { VaultPageDef } from "#/vault/page/session/index.ts";

/**
 * @hime5 extension.grid-updates.grid-updates
 * @stability experimental
 */
export const gridUpdates = {
  ChoseTab: VaultPageDef.update("ChoseTab", (step, { tab }) => step.evolve({ tab })),
  ToggledPending: VaultPageDef.update("ToggledPending", (step) =>
    step.evolve({ showsPending: !step.model.showsPending }),
  ),
  Measured: VaultPageDef.update("Measured", (step, { width }) => step.evolve({ width })),
};
