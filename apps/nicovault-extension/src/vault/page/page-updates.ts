import { Option } from "effect";

import { folderUpdates } from "./folder/index.ts";
import { gridUpdates } from "./grid/index.ts";
import { homeUpdates } from "./home/index.ts";
import { listUpdates } from "./lists/index.ts";
import { noticeUpdates } from "./notices/index.ts";
import { playUpdates } from "./playing/index.ts";
import { rulesUpdates } from "./rules/index.ts";
import { searchUpdates } from "./searching/index.ts";
import { VaultPageDef } from "./session/index.ts";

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
