import { MATCHED } from "@nicovault/schema";
import { Option, Record, pipe } from "effect";
import { Command } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";

import { ALL_VIDEOS } from "#/vault/catalog/index.ts";
import { HOME, PageMessage, VaultPageDef } from "#/vault/session/index.ts";

import { ChangeVault } from "./change-vault.ts";
import { savable, withUnsaved } from "./drafts.ts";
import { SaveDraft } from "./save-draft.ts";
import { TitleRef } from "./title-ref.ts";

/**
 * @hime5 extension.list-updates.list-updates
 * @stability experimental
 */
export const listUpdates = {
  ChoseView: VaultPageDef.update("ChoseView", (step, { viewId }) =>
    step.evolve({
      viewId,
      tab: MATCHED,
      problem: "",
      search: "",
      searchesHere: false,
      showsRules: false,
      selected: [],
      anchor: "",
    }),
  ),
  CreatedView: VaultPageDef.update("CreatedView", (step, { view }) =>
    step
      .evolve({
        viewId: view.viewId,
        tab: MATCHED,
        problem: "",
        search: "",
        drafts: {
          ...pipe(step.model.drafts, Record.remove(ALL_VIDEOS.viewId)),
          [view.viewId]: view,
        },
      })
      .run(HtmlCommand.focus(TitleRef, () => PageMessage.DidWork()))
      .run(HtmlCommand.select(TitleRef, () => PageMessage.DidWork())),
  ),
  RemovedView: VaultPageDef.update("RemovedView", (step, { name, viewId }) => {
    const text = `「${name}」を削除しました`;
    return step
      .evolve({
        viewId: HOME,
        search: "",
        selected: [],
        drafts: Record.remove(viewId),
      })
      .run(Command.interrupt(SaveDraft, { viewId }))
      .run(ChangeVault.make({ change: { _tag: "RemoveView", viewId, text } }));
  }),
  EditedView: VaultPageDef.update("EditedView", (step, { view }) => {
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
  }),
  ReorderedViews: VaultPageDef.update("ReorderedViews", (step, { views }) =>
    step
      .evolve({ drafts: {} })
      .run(Command.interrupt(SaveDraft))
      .run(
        ChangeVault.make({
          change: { _tag: "SaveViews", views: withUnsaved(step.model, views) },
        }),
      ),
  ),
};
