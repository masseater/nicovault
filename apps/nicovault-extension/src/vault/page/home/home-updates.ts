import { VaultPageDef } from "#/vault/page/session/index.ts";

/** @hime5 extension.home-updates.again */
const AGAIN = 1;

/**
 * @hime5 extension.home-updates.home-updates
 * @stability experimental
 */
export const homeUpdates = {
  Rerolled: VaultPageDef.update("Rerolled", (step) =>
    step.evolve({ rerolled: step.model.rerolled + AGAIN }),
  ),
};
