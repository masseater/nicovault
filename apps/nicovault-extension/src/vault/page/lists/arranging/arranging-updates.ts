import { Option, Record, pipe } from "effect";

import { shownIn } from "#/vault/page/catalog/index.ts";
import { VaultPageDef } from "#/vault/page/session/index.ts";

import { arrangedLists, arrangedVideos, canArrange, shownIds } from "./arranged.ts";
import { movedTo, movedToEdge } from "./arranging.ts";

/** @hime5 extension.arranging-updates.let-go */
const LET_GO = { grabbed: "", dropping: "" };

/**
 * @hime5 extension.arranging-updates.arranging-updates
 * @stability experimental
 */
export const arrangingUpdates = {
  Grabbed: VaultPageDef.update("Grabbed", (step, { id }) =>
    step.evolve({ grabbed: id, dropping: "" }),
  ),
  DraggedOver: VaultPageDef.update("DraggedOver", (step, { id }) => step.evolve({ dropping: id })),
  ArrangedLists: VaultPageDef.update("ArrangedLists", (step, wanted) => {
    const change = pipe(
      shownIn(step),
      Option.flatMap((showed) => arrangedLists(showed, wanted)),
    );
    if (Option.isNone(change)) {
      return step.evolve(LET_GO);
    }
    return step.evolve({ ...LET_GO, drafts: {} }).run(change.value);
  }),
  ArrangedVideos: VaultPageDef.update("ArrangedVideos", (step, { target, videoIds }) => {
    const change = pipe(
      shownIn(step),
      Option.filter(canArrange),
      Option.flatMap((showed) =>
        pipe(
          movedTo(shownIds(showed), { moving: videoIds, target }),
          Option.flatMap((arrangement) => arrangedVideos(showed, videoIds, arrangement)),
        ),
      ),
    );
    if (Option.isNone(change)) {
      return step.evolve(LET_GO);
    }
    return step.evolve({ ...LET_GO, drafts: Record.remove(step.model.viewId) }).run(change.value);
  }),
  MovedSelection: VaultPageDef.update("MovedSelection", (step, { toEnd }) => {
    const { selected, viewId } = step.model;
    const change = pipe(
      shownIn(step),
      Option.filter(canArrange),
      Option.flatMap((showed) =>
        arrangedVideos(
          showed,
          selected,
          movedToEdge(shownIds(showed), { moving: selected, toEnd }),
        ),
      ),
    );
    if (Option.isNone(change)) {
      return step.model;
    }
    return step.evolve({ drafts: Record.remove(viewId) }).run(change.value);
  }),
};
