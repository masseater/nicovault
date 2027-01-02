import { VaultPageDef } from "#/vault/page/session/index.ts";

import { TendFolder } from "./tend-folder.ts";

/**
 * @hime5 extension.folder-updates.folder-updates
 * @stability experimental
 */
export const folderUpdates = {
  TendedFolder: VaultPageDef.update("TendedFolder", (step, { act }) =>
    step.run(TendFolder.make({ act })),
  ),
};
