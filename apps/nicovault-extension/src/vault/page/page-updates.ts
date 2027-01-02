import { Option } from "effect";

import { folderUpdates } from "#/vault/folder/index.ts";
import { gridUpdates } from "#/vault/grid/index.ts";
import { homeUpdates } from "#/vault/home/index.ts";
import { listUpdates } from "#/vault/lists/index.ts";
import { noticeUpdates } from "#/vault/notices/index.ts";
import { playUpdates } from "#/vault/playing/index.ts";
import { rulesUpdates } from "#/vault/rules/index.ts";
import { searchUpdates } from "#/vault/searching/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

/**
 * @hime5 extension.page-updates.page-updates
 * @stability experimental
 */
export const pageUpdates = {
  ...folderUpdates,
  ...gridUpdates,
  ...homeUpdates,
  ...listUpdates,
  ...noticeUpdates,
  ...playUpdates,
  ...rulesUpdates,
  ...searchUpdates,
  OpenedDialog: VaultPageDef.update("OpenedDialog", (step, { dialog }) =>
    step.evolve({ dialog: Option.some(dialog) }),
  ),
  ClosedDialog: VaultPageDef.update("ClosedDialog", (step) =>
    step.evolve({ dialog: Option.none() }),
  ),
  DidWork: VaultPageDef.update("DidWork", (step) => step.model),
};
