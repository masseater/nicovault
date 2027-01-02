import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";

import { ListChooser } from "./import-dialog.ts";

/** @stability experimental */
export const ImportDialog = VaultPageDef.fragment((html) =>
  ListChooser(html, {
    onEmit: {
      Dismissed: () => PageMessage.ClosedDialog(),
      Failed: ({ text }) => PageMessage.FailedWork({ text }),
    },
  }),
);
