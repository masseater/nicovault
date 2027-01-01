import { Layer } from "effect";

import { backgroundLayer } from "./background.ts";
import { changeVaultLayer } from "./change-vault.ts";
import { expireNoticeLayer } from "./expire-notice.ts";
import { exportVaultLayer } from "./export-vault.ts";
import { followMylistLayer } from "./follow-mylist.ts";
import { refreshVaultLayer } from "./refresh-vault.ts";
import { restoreVaultLayer } from "./restore-vault.ts";
import { runJudgmentLayer } from "./run-judgment.ts";
import { saveDraftLayer } from "./save-draft.ts";

export { ControlImport, PlayVideos } from "./background.ts";
export { ChangeVault } from "./change-vault.ts";
export { ExpireNotice } from "./expire-notice.ts";
export { ExportVault } from "./export-vault.ts";
export { FollowMylist } from "./follow-mylist.ts";
export { RefreshVault } from "./refresh-vault.ts";
export { RestoreVault } from "./restore-vault.ts";
export { RunJudgment } from "./run-judgment.ts";
export { SaveDraft } from "./save-draft.ts";

/**
 * @hime5 extension.commands.commands-layer
 * @stability experimental
 */
export const commandsLayer = Layer.mergeAll(
  backgroundLayer,
  changeVaultLayer,
  expireNoticeLayer,
  exportVaultLayer,
  followMylistLayer,
  refreshVaultLayer,
  restoreVaultLayer,
  runJudgmentLayer,
  saveDraftLayer,
);
