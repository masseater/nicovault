import { Array as Arr, Effect, pipe } from "effect";

import type { Binding } from "./binding.ts";
import { gatherVideos } from "./gather-videos.ts";
import type { Settling } from "./settling-views.ts";
import type { Done, Undo, Vault } from "./vault.ts";
import { viewChoicesFor } from "./view-choices.ts";
import { addView, arrangeViews, placeVideos, removeView } from "./views.ts";

export const listsIn = (
  { bound, undoable, undoing }: Binding,
  { edit, forget }: Settling,
): Vault["Service"]["lists"] => {
  const saved = undoable(arrangeViews);
  const removed = undoable(removeView);
  const added = bound(addView);
  return {
    add: (draft, videoIds) =>
      added(draft, videoIds).pipe(
        Effect.map(({ changes, view }) => ({ view, undo: undoing(changes) })),
      ),
    edit: bound(edit),
    save: (views): Done<Undo> => {
      const viewIds = pipe(
        views,
        Arr.map(({ viewId }) => viewId),
      );
      return forget(viewIds).pipe(Effect.andThen(saved(views)));
    },
    remove: (viewId) => forget([viewId]).pipe(Effect.andThen(removed(viewId))),
    place: undoable(placeVideos),
    gather: bound(gatherVideos),
    choicesFor: bound(viewChoicesFor),
  };
};
