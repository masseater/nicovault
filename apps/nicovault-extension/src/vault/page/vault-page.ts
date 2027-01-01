import { Option, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Subscription } from "effect/ui";
import { HtmlSubscription } from "effect/ui/html";

import {
  ChangeVault,
  ControlImport,
  ExpireNotice,
  FollowMylist,
  RefreshVault,
  RunJudgment,
} from "#/vault/commands/index.ts";
import { importRequests } from "#/vault/data/index.ts";
import { FIRST_MODEL, PageMessage, checksOf } from "#/vault/state/index.ts";

import { PageFrame } from "./frame/index.ts";
import { VaultPageDef } from "./page-def.ts";
import { SHORTCUTS, pageUpdates } from "./updates/index.ts";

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
  update: {
    ...pageUpdates,
    ApprovedJudgment: (step, { mode, tasks, viewId }) =>
      step
        .evolve({ checks: Option.some(checksOf(tasks)), problem: "" })
        .run(RunJudgment.make({ viewId, mode, tasks })),
    ClickedAbort: (step) =>
      step.evolve({ checks: Option.none() }).run(Command.interrupt(RunJudgment)),
    EndedJudgment: (step, { problem }) => step.evolve({ checks: Option.none(), problem }),
    OpenedDialog: (step, { dialog }) => step.evolve({ dialog: Option.some(dialog) }),
    ClosedDialog: (step) => step.evolve({ dialog: Option.none() }),
    SwitchedFollowing: (step, { follows }) => step.run(FollowMylist.make({ follows })),
    DidWork: (step) => step.model,
    FailedWork: (step, { text }) =>
      step
        .evolve({ notice: Option.some({ text, canUndo: false }) })
        .run(Command.interrupt(ExpireNotice)),
    ControlledImport: (step, { request }) =>
      step.evolve({ dialog: Option.none() }).run(ControlImport.make({ request })),
  },
  view: (html, model) =>
    AsyncResult.match(html.queries.vault, {
      onInitial: () => html.div.class("page"),
      onFailure: () =>
        html.p.class("empty").attr("role", "alert").children("保存した動画を読めませんでした"),
      onSuccess: ({ value: snapshot }) => PageFrame(html, { model, snapshot }),
    }),
});
