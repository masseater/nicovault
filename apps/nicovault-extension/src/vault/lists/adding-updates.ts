import { Option, String as Str, Struct } from "effect";

import { VaultPageDef } from "#/vault/session/index.ts";

import { ChangeVault } from "./change-vault.ts";
import { create, place, purge } from "./edits.ts";
import { NOTHING_SELECTED } from "./nothing-selected.ts";

const isBrowsing = ({ text }: Readonly<{ text: string }>): boolean => Str.isEmpty(text);

/**
 * @hime5 extension.adding-updates.adding-updates
 * @stability experimental
 */
export const addingUpdates = {
  OpenedAdding: VaultPageDef.update("OpenedAdding", (step, { videoIds }) =>
    step.evolve({ adding: Option.some({ videoIds, text: "" }) }),
  ),
  NamedAdding: VaultPageDef.update("NamedAdding", (step, { text }) =>
    step.evolve({ adding: Option.map(Struct.assign({ text })) }),
  ),
  ClosedAdding: VaultPageDef.update("ClosedAdding", (step) =>
    step.evolve({ adding: Option.none() }),
  ),
  RequestedView: VaultPageDef.update("RequestedView", (step, requested) =>
    step.evolve({ ...NOTHING_SELECTED, adding: Option.filter(isBrowsing) }).run(create(requested)),
  ),
  PlacedVideos: VaultPageDef.update("PlacedVideos", (step, placed) =>
    step.evolve({ ...NOTHING_SELECTED, adding: Option.filter(isBrowsing) }).run(place(placed)),
  ),
  PurgedVideos: VaultPageDef.update("PurgedVideos", (step, { videoIds }) =>
    step.evolve(NOTHING_SELECTED).run(purge(videoIds)),
  ),
  DraggedOver: VaultPageDef.update("DraggedOver", (step, { viewId }) =>
    step.evolve({ dropping: viewId }),
  ),
  ClickedUndo: VaultPageDef.update("ClickedUndo", (step) =>
    step.run(ChangeVault.make({ change: { _tag: "Undo" } })),
  ),
};
