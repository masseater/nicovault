import { Option } from "effect";

import { VaultPageDef } from "#/vault/session/index.ts";

import { ControlImport } from "./control-import.ts";

/**
 * @hime5 extension.import-updates.import-updates
 * @stability experimental
 */
export const importUpdates = {
  ControlledImport: VaultPageDef.update("ControlledImport", (step, { request }) =>
    step.evolve({ dialog: Option.none() }).run(ControlImport.make({ request })),
  ),
};
