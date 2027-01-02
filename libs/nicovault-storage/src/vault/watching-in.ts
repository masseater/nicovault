import { Effect, Stream } from "effect";

import { failed } from "./binding.ts";
import type { Binding } from "./binding.ts";
import { notePlay, watchPlays } from "./plays.ts";
import { projectSavedIds } from "./project-saved-ids.ts";
import { watchSnapshots } from "./snapshot.ts";
import { watchChanges } from "./watch-changes.ts";

/** @stability unstable */
export const watchingIn = Effect.fn(function* watchingIn({ bound }: Binding) {
  const snapshots = yield* watchSnapshots;
  const plays = yield* watchPlays;
  const changes = yield* watchChanges;
  return {
    changes: changes.pipe(Stream.mapError(failed)),
    snapshots: snapshots.pipe(Stream.mapError(failed)),
    plays: plays.pipe(Stream.mapError(failed)),
    notePlay: bound(notePlay),
    projectSavedIds: bound(projectSavedIds)(),
  };
});
