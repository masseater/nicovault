import { Array as Arr, Option, pipe } from "effect";

import { ExportVault } from "./export-vault.ts";
import { FollowMylist } from "./follow-mylist.ts";
import { OptionsDef, OptionsEvents } from "./options-def.ts";
import { RestoreVault } from "./restore-vault.ts";

/**
 * @hime5 extension.options-updates.options-updates
 * @stability experimental
 */
export const optionsUpdates = {
  SwitchedFollowing: OptionsDef.update("SwitchedFollowing", (step, { follows }) =>
    step.run(FollowMylist.make({ follows })),
  ),
  TendedFolder: OptionsDef.update("TendedFolder", (step, { act }) =>
    step.emit(OptionsEvents.TendedFolder({ act })),
  ),
  ClickedExport: OptionsDef.update("ClickedExport", (step) => step.run(ExportVault.make({}))),
  ChoseBackup: OptionsDef.update("ChoseBackup", (step, { files }) =>
    pipe(
      Arr.head(files),
      Option.match({
        onNone: () => step.model,
        onSome: (file) => step.run(RestoreVault.make({ file })),
      }),
    ),
  ),
  Restored: OptionsDef.update("Restored", (step, { count }) =>
    step.emit(OptionsEvents.Restored({ count })),
  ),
  OpenedSettings: OptionsDef.update("OpenedSettings", (step) =>
    step.evolve({ showsSettings: true }),
  ),
  Closed: OptionsDef.update("Closed", (step) =>
    step.evolve({ showsSettings: false }).emit(OptionsEvents.Dismissed()),
  ),
  DidWork: OptionsDef.update("DidWork", (step) => step.model),
  Failed: OptionsDef.update("Failed", (step, { text }) =>
    step.emit(OptionsEvents.Failed({ text })),
  ),
};
