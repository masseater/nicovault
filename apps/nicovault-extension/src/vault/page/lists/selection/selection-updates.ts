import { Array as Arr, Option, pipe } from "effect";

import { ALL_VIDEOS, shownIn } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { place, purge } from "#/vault/page/lists/edits.ts";
import { NOTHING_SELECTED } from "#/vault/page/lists/nothing-selected.ts";
import { takenOut } from "#/vault/page/lists/placing.ts";
import { VaultPageDef } from "#/vault/page/session/index.ts";

import { allIn, toggledIn } from "./selecting.ts";

const removal = (showed: Showing, videoIds: readonly string[]): ReturnType<typeof purge> => {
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
};
