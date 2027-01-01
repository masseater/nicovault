import { MATCHED } from "@nicovault/schema";
import { Option, Record, pipe } from "effect";
import { Command } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";

import { ChangeVault, SaveDraft } from "#/vault/commands/index.ts";
import { VaultPageDef } from "#/vault/page/page-def.ts";
import { TitleRef } from "#/vault/page/page-refs.ts";
import { ALL_VIDEOS, HOME, PageMessage, savable, withUnsaved } from "#/vault/state/index.ts";

/** @hime5 extension.view-updates.again */
const AGAIN = 1;

/**
 * @hime5 extension.view-updates.view-updates
 * @stability experimental
 */
export const viewUpdates = {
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
  ChoseTab: VaultPageDef.update("ChoseTab", (step, { tab }) => step.evolve({ tab })),
  ToggledRules: VaultPageDef.update("ToggledRules", (step) =>
    step.evolve({ showsRules: !step.model.showsRules, tab: MATCHED }),
  ),
  Rerolled: VaultPageDef.update("Rerolled", (step) =>
    step.evolve({ rerolled: step.model.rerolled + AGAIN }),
  ),
  ToggledPending: VaultPageDef.update("ToggledPending", (step) =>
    step.evolve({ showsPending: !step.model.showsPending }),
  ),
  Measured: VaultPageDef.update("Measured", (step, { width }) => step.evolve({ width })),
};
