import { PageMessage, VaultPageDef } from "#/vault/page/session/index.ts";

import { Options } from "./options-dialog.ts";

/** @stability experimental */
export const OptionsDialog = VaultPageDef.fragment((html, isOpen: boolean) =>
  Options(html, {
    props: { isOpen },
    onEmit: {
      TendedFolder: ({ act }) => PageMessage.TendedFolder({ act }),
      Dismissed: () => PageMessage.ClosedDialog(),
      Restored: ({ count }) => PageMessage.RestoredBackup({ count }),
      Failed: ({ text }) => PageMessage.FailedWork({ text }),
    },
  }),
);
