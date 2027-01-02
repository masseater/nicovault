import { Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Subscription } from "effect/ui";
import { HtmlSubscription } from "effect/ui/html";

import { RefreshVault, importRequests } from "#/vault/importing/index.ts";
import { ChangeVault } from "#/vault/lists/index.ts";
import { FIRST_MODEL, PageMessage, VaultPageDef } from "#/vault/session/index.ts";

import { PageFrame } from "./page-frame.ts";
import { pageUpdates } from "./page-updates.ts";
import { SHORTCUTS } from "./shortcuts.ts";

/**
 * @hime5 nicovault-extension.vault.page.vault-page.vault-page-def
 * @stability experimental
 */
export const VaultPage = VaultPageDef.make({
  init: (step) =>
    step
      .set(FIRST_MODEL)
      .run(ChangeVault.make({ change: { _tag: "Project" } }))
      .run(RefreshVault.make({})),
  subscriptions: () => [
    Subscription.make(
      "import-requests",
      importRequests.pipe(Stream.map(() => PageMessage.OpenedDialog({ dialog: "import" }))),
    ),
    HtmlSubscription.shortcuts(SHORTCUTS, { preventDefault: true }),
  ],
  update: pageUpdates,
  view: (html, model) =>
    AsyncResult.match(html.queries.vault, {
      onInitial: () => html.div.class("page"),
      onFailure: () =>
        html.p.class("empty").attr("role", "alert").children("保存した動画を読めませんでした"),
      onSuccess: ({ value: snapshot }) => PageFrame(html, { model, snapshot }),
    }),
});
