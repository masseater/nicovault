import { Option } from "effect";
import { Command } from "effect/ui";

import { VaultPageDef } from "#/vault/page/session/index.ts";

import { ExpireNotice } from "./expire-notice.ts";

/**
 * @hime5 extension.notice-updates.notice-updates
 * @stability experimental
 */
export const noticeUpdates = {
  Changed: VaultPageDef.update("Changed", (step, { stays, text }) => {
    const told = step.evolve({ notice: Option.some({ text, canUndo: true }) });
    if (stays) {
      return told.run(Command.interrupt(ExpireNotice));
    }
    return told.run(ExpireNotice.make({}));
  }),
  FailedWork: VaultPageDef.update("FailedWork", (step, { text }) =>
    step
      .evolve({ notice: Option.some({ text, canUndo: false }) })
      .run(Command.interrupt(ExpireNotice)),
  ),
  Told: VaultPageDef.update("Told", (step, { text }) =>
    step.evolve({ notice: Option.some({ text, canUndo: false }) }).run(ExpireNotice.make({})),
  ),
  Undone: VaultPageDef.update("Undone", (step) =>
    step
      .evolve({ notice: Option.some({ text: "元に戻しました", canUndo: false }) })
      .run(ExpireNotice.make({})),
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
  HeldNotice: VaultPageDef.update("HeldNotice", (step) =>
    step.run(Command.interrupt(ExpireNotice)),
  ),
  ReleasedNotice: VaultPageDef.update("ReleasedNotice", (step) => step.run(ExpireNotice.make({}))),
  DismissedNotice: VaultPageDef.update("DismissedNotice", (step) =>
    step.evolve({ notice: Option.none() }),
  ),
};
