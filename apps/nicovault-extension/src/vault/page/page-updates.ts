import { Option } from "effect";

import { importUpdates } from "#/vault/importing/index.ts";
import { judgmentUpdates } from "#/vault/judging/index.ts";
import { noticeUpdates } from "#/vault/notices/index.ts";
import { optionsUpdates } from "#/vault/options/index.ts";
import { playUpdates } from "#/vault/playing/index.ts";
import { selectionUpdates } from "#/vault/selection/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

import { contentUpdates } from "./content-updates.ts";

/**
 * @hime5 extension.page-updates.page-updates
 * @stability experimental
 */
export const pageUpdates = {
  ...contentUpdates,
  ...importUpdates,
  ...judgmentUpdates,
  ...noticeUpdates,
  ...optionsUpdates,
  ...playUpdates,
  ...selectionUpdates,
  OpenedDialog: VaultPageDef.update("OpenedDialog", (step, { dialog }) =>
    step.evolve({ dialog: Option.some(dialog) }),
  ),
  ClosedDialog: VaultPageDef.update("ClosedDialog", (step) =>
    step.evolve({ dialog: Option.none() }),
  ),
  DidWork: VaultPageDef.update("DidWork", (step) => step.model),
};
