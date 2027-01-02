import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";

import { ImportDialog } from "./import-dialog.ts";

/** @stability experimental */
export const ChooseLists = VaultPageDef.fragment((html) =>
  ImportDialog(html, {
    onEmit: {
      Dismissed: () => PageMessage.ClosedDialog(),
      Chosen: ({ sources, wantsDetails }) =>
        PageMessage.ControlledImport({ request: { _tag: "StartImport", sources, wantsDetails } }),
    },
  }),
);
