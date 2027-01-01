import { MATCHED } from "@nicovault/schema";
import { Array as Arr, Option, String as Str, Struct, pipe } from "effect";
import { Command } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";

import { ChangeVault, ExpireNotice } from "#/vault/commands/index.ts";
import { VaultPageDef } from "#/vault/page/page-def.ts";
import { SearchRef } from "#/vault/page/page-refs.ts";
import {
  ALL_VIDEOS,
  PageMessage,
  allIn,
  amountText,
  takenOut,
  toggledIn,
} from "#/vault/state/index.ts";
import type { Showing } from "#/vault/state/index.ts";

import { shownIn } from "./shown-in.ts";

/** @hime5 extension.selection-updates.shortcuts */
export const SHORTCUTS = [
  { key: "/", message: PageMessage.FocusedSearch() },
  { key: "a", mod: true, message: PageMessage.SelectedAll() },
  { key: "Escape", message: PageMessage.ClearedSelection(), whileTyping: true },
  { key: "v", message: PageMessage.AddedSelection() },
  { key: "Delete", message: PageMessage.RemovedSelection() },
  { key: "Backspace", message: PageMessage.RemovedSelection() },
  { key: "z", mod: true, message: PageMessage.ClickedUndo() },
] as const;

/** @hime5 extension.selection-updates.nothing-selected */
const NOTHING_SELECTED = { selected: [], anchor: "", dropping: "" };

const isBrowsing = ({ text }: Readonly<{ text: string }>): boolean => Str.isEmpty(text);

type Issued = ReturnType<typeof ChangeVault.make>;

const purge = (videoIds: readonly string[]): Issued =>
  ChangeVault.make({
    change: { _tag: "PurgeVideos", videoIds, text: `${amountText(videoIds)}を削除しました` },
  });

const madeText = (name: string, videoIds: readonly string[]): string =>
  Arr.match(videoIds, {
    onEmpty: () => `「${name}」を作りました`,
    onNonEmpty: (added) => `「${name}」を作り、${amountText(added)}を追加しました`,
  });

const place = ({
  _tag,
  ...placing
}: Extract<typeof PageMessage.Type, { _tag: "PlacedVideos" }>): Issued =>
  ChangeVault.make({ change: { _tag: "PlaceVideos", ...placing } });

const removal = (showed: Showing, videoIds: readonly string[]): Issued => {
  if (showed.view.viewId === ALL_VIDEOS.viewId) {
    return purge(videoIds);
  }
  return place(takenOut(showed, videoIds));
};

/**
 * @hime5 extension.selection-updates.selection-updates
 * @stability experimental
 */
export const selectionUpdates = {
  Searched: VaultPageDef.update("Searched", (step, { text }) =>
    step.evolve({ search: text, anchor: "", selected: [], tab: MATCHED }),
  ),
  ChoseScope: VaultPageDef.update("ChoseScope", (step, { searchesHere }) =>
    step.evolve({ searchesHere, tab: MATCHED, selected: [] }),
  ),
  FocusedSearch: VaultPageDef.update("FocusedSearch", (step) =>
    step
      .run(HtmlCommand.focus(SearchRef, () => PageMessage.DidWork()))
      .run(HtmlCommand.select(SearchRef, () => PageMessage.DidWork())),
  ),
  ToggledVideo: VaultPageDef.update("ToggledVideo", (step, pressed) =>
    pipe(
      shownIn(step),
      Option.match({
        onNone: () => step.model,
        onSome: (showed) =>
          step.evolve({ selected: toggledIn(showed, pressed), anchor: pressed.videoId }),
      }),
    ),
  ),
  SelectedAll: VaultPageDef.update("SelectedAll", (step) =>
    step.evolve({
      selected: pipe(
        shownIn(step),
        Option.map(allIn),
        Option.getOrElse(() => []),
      ),
    }),
  ),
  ClearedSelection: VaultPageDef.update("ClearedSelection", (step) => {
    if (Arr.isReadonlyArrayEmpty(step.model.selected)) {
      return step.evolve({ search: "", searchesHere: false });
    }
    return step.evolve(NOTHING_SELECTED);
  }),
  AddedSelection: VaultPageDef.update("AddedSelection", (step) => {
    const { selected } = step.model;
    return step.evolve({
      adding: pipe(
        Option.some({ videoIds: selected, text: "" }),
        Option.filter(({ videoIds }) => Arr.isReadonlyArrayNonEmpty(videoIds)),
      ),
    });
  }),
  RemovedSelection: VaultPageDef.update("RemovedSelection", (step) => {
    const { selected } = step.model;
    const wanted = pipe(
      shownIn(step),
      Option.filter(() => Arr.isReadonlyArrayNonEmpty(selected)),
      Option.map((showed) => removal(showed, selected)),
    );
    const cleared = step.evolve(NOTHING_SELECTED);
    if (Option.isNone(wanted)) {
      return step.model;
    }
    return cleared.run(wanted.value);
  }),
  OpenedAdding: VaultPageDef.update("OpenedAdding", (step, { videoIds }) =>
    step.evolve({ adding: Option.some({ videoIds, text: "" }) }),
  ),
  NamedAdding: VaultPageDef.update("NamedAdding", (step, { text }) =>
    step.evolve({ adding: Option.map(Struct.assign({ text })) }),
  ),
  ClosedAdding: VaultPageDef.update("ClosedAdding", (step) =>
    step.evolve({ adding: Option.none() }),
  ),
  RequestedView: VaultPageDef.update("RequestedView", (step, { opens, videoIds, view }) => {
    const text = madeText(view.name, videoIds);
    return step
      .evolve({ ...NOTHING_SELECTED, adding: Option.filter(isBrowsing) })
      .run(ChangeVault.make({ change: { _tag: "CreateView", view, videoIds, opens, text } }));
  }),
  PlacedVideos: VaultPageDef.update("PlacedVideos", (step, placed) =>
    step.evolve({ ...NOTHING_SELECTED, adding: Option.filter(isBrowsing) }).run(place(placed)),
  ),
  PurgedVideos: VaultPageDef.update("PurgedVideos", (step, { videoIds }) =>
    step.evolve(NOTHING_SELECTED).run(purge(videoIds)),
  ),
  DraggedOver: VaultPageDef.update("DraggedOver", (step, { viewId }) =>
    step.evolve({ dropping: viewId }),
  ),
  Changed: VaultPageDef.update("Changed", (step, { stays, text }) => {
    const told = step.evolve({ notice: Option.some({ text, canUndo: true }) });
    if (stays) {
      return told.run(Command.interrupt(ExpireNotice));
    }
    return told.run(ExpireNotice.make({}));
  }),
  ClickedUndo: VaultPageDef.update("ClickedUndo", (step) =>
    step.run(ChangeVault.make({ change: { _tag: "Undo" } })),
  ),
  Undone: VaultPageDef.update("Undone", (step) =>
    step
      .evolve({ notice: Option.some({ text: "元に戻しました", canUndo: false }) })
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
