import { MATCHED } from "@nicovault/schema";
import { Array as Arr, Option, Predicate, Record, Stream, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Subscription } from "effect/ui";

import {
  ChangeVault,
  ExportVault,
  FollowMylist,
  RefreshVault,
  RestoreVault,
  RunJudgment,
  SaveDraft,
} from "#/vault/commands/index.ts";
import { importRequests } from "#/vault/data/index.ts";
import {
  ALL_VIDEOS,
  FIRST_MODEL,
  checksOf,
  savable,
  unsaved,
  withUnsaved,
  showing,
  PageMessage,
} from "#/vault/state/index.ts";

import { PageBody } from "./page-body.ts";
import { VaultPageDef } from "./page-def.ts";
import { Sidebar } from "./sidebar.ts";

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
  ],
  update: {
    ChoseView: (step, { viewId }) => step.evolve({ viewId, tab: MATCHED, problem: "" }),
    RequestedView: (step, { videoIds, view }) =>
      step.run(ChangeVault.make({ change: { _tag: "CreateView", view, videoIds } })),
    ChoseVideo: (step, { video }) => step.evolve({ adding: Option.some(video) }),
    ClosedAdding: (step) => step.evolve({ adding: Option.none() }),
    CreatedView: (step, { viewId }) =>
      step.evolve({
        viewId,
        tab: MATCHED,
        problem: "",
        adding: Option.none(),
        drafts: Record.remove(ALL_VIDEOS.viewId),
      }),
    EditedView: (step, { view }) => {
      const edited = step.evolve({
        drafts: Record.set(view.viewId, view),
        dialog: Option.none(),
        problem: "",
      });
      return pipe(
        savable(view),
        Option.match({
          onNone: () => edited,
          onSome: (saved) => edited.run(SaveDraft.make({ viewId: saved.viewId, view: saved })),
        }),
      );
    },
    ReorderedViews: (step, { views }) =>
      step
        .evolve({ drafts: {} })
        .run(Command.interrupt(SaveDraft))
        .run(
          ChangeVault.make({
            change: { _tag: "SaveViews", views: withUnsaved(step.model, views) },
          }),
        ),
    ChoseTab: (step, { tab }) => step.evolve({ tab }),
    ToggledPending: (step) => step.evolve({ showsPending: !step.model.showsPending }),
    ToggledOverride: (step, { decision, videoId, viewId }) => {
      if (decision === "none") {
        return step.run(ChangeVault.make({ change: { _tag: "Undecide", viewId, videoId } }));
      }
      return step.run(ChangeVault.make({ change: { _tag: "Decide", viewId, videoId, decision } }));
    },
    Asked: (step, { question }) => step.evolve({ question: Option.some(question) }),
    Cancelled: (step) => step.evolve({ question: Option.none() }),
    Confirmed: (step, { question }) => {
      const closed = step.evolve({ question: Option.none() });
      if (Predicate.isTagged(question, "PurgeVideo")) {
        const { videoId } = question;
        return closed.run(ChangeVault.make({ change: { _tag: "PurgeVideo", videoId } }));
      }
      const { viewId } = question;
      return step
        .evolve({
          question: Option.none(),
          viewId: ALL_VIDEOS.viewId,
          drafts: Record.remove(viewId),
        })
        .run(Command.interrupt(SaveDraft, { viewId }))
        .run(ChangeVault.make({ change: { _tag: "RemoveView", viewId } }));
    },
    Measured: (step, { width }) => step.evolve({ width }),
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
    ClickedExport: (step) =>
      step.run(Command.interrupt(SaveDraft)).run(ExportVault.make({ views: unsaved(step.model) })),
    ChoseBackup: (step, { files }) =>
      pipe(
        Arr.head(files),
        Option.match({
          onNone: () => step.model,
          onSome: (file) => step.run(Command.interrupt(SaveDraft)).run(RestoreVault.make({ file })),
        }),
      ),
    RestoredBackup: (step, { count }) =>
      step.evolve({ drafts: {}, notice: `${count.toLocaleString()} 件の動画を読み込みました` }),
    DidWork: (step) => step.model,
    FailedWork: (step, { text }) => step.evolve({ notice: text }),
    DismissedNotice: (step) => step.evolve({ notice: "" }),
  },
  view: (html, model) =>
    AsyncResult.match(html.queries.vault, {
      onInitial: () => html.div.class("page"),
      onFailure: () =>
        html.p.class("empty").attr("role", "alert").children("保存した動画を読めませんでした"),
      onSuccess: ({ value: snapshot }) => {
        const status = AsyncResult.value(html.queries.status);
        const isFollowing = pipe(AsyncResult.value(html.queries.following), Option.contains(true));
        return html.div
          .class("page")
          .children(
            Sidebar(html, { isFollowing, model, snapshot, status }),
            PageBody(html, showing(model, snapshot)),
          );
      },
    }),
});
