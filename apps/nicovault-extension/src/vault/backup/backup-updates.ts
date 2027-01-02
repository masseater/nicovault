import { Array as Arr, Option, pipe } from "effect";
import { Command } from "effect/ui";

import { SaveDraft, unsaved } from "#/vault/lists/index.ts";
import { ExpireNotice } from "#/vault/notices/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

import { ExportVault } from "./export-vault.ts";
import { RestoreVault } from "./restore-vault.ts";

/**
 * @hime5 extension.backup-updates.backup-updates
 * @stability experimental
 */
export const backupUpdates = {
  ClickedExport: VaultPageDef.update("ClickedExport", (step) =>
    step.run(Command.interrupt(SaveDraft)).run(ExportVault.make({ views: unsaved(step.model) })),
  ),
  ChoseBackup: VaultPageDef.update("ChoseBackup", (step, { files }) =>
    pipe(
      Arr.head(files),
      Option.match({
        onNone: () => step.model,
        onSome: (file) => step.run(Command.interrupt(SaveDraft)).run(RestoreVault.make({ file })),
      }),
    ),
  ),
  RestoredBackup: VaultPageDef.update("RestoredBackup", (step, { count }) =>
    step
      .evolve({
        drafts: {},
        notice: Option.some({
          text: `${count.toLocaleString()} 件の動画を読み込みました`,
          canUndo: false,
        }),
      })
      .run(ExpireNotice.make({})),
  ),
};
