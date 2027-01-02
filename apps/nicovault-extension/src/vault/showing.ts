import { EXCLUDED, MATCHED, PENDING } from "@nicovault/schema";
import { Array as Arr, Option, Record, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import { ALL_VIDEOS, evaluable, evaluated, searched } from "#/vault/catalog/index.ts";
import type { Evaluated, Snapshot, View, ViewEntry } from "#/vault/catalog/index.ts";
import type { PageModel } from "#/vault/session/index.ts";

export const viewOf = (
  { drafts, viewId }: Pick<typeof PageModel.Type, "drafts" | "viewId">,
  { views }: Snapshot,
): View =>
  pipe(
    Record.get(drafts, viewId),
    Option.orElse(() =>
      pipe(
        views,
        Arr.findFirst((view) => view.viewId === viewId),
      ),
    ),
    Option.getOrElse(() => ALL_VIDEOS),
  );

const shownView = (model: typeof PageModel.Type, snapshot: Snapshot): View => {
  if (model.search !== "" && !model.searchesHere) {
    return ALL_VIDEOS;
  }
  return viewOf(model, snapshot);
};

/** @hime5 extension.showing.showing */
export type Showing = Readonly<{
  model: typeof PageModel.Type;
  snapshot: Snapshot;
  view: View;
  result: Evaluated;
  whole: Evaluated;
}>;

export const showing = (model: typeof PageModel.Type, snapshot: Snapshot): Showing => {
  const view = shownView(model, snapshot);
  const whole = evaluated(snapshot, evaluable(view));
  return { model, snapshot, view, whole, result: searched(snapshot, whole, model.search) };
};

/** @hime5 extension.showing.source */
type Source = Readonly<{
  model: typeof PageModel.Type;
  queries: Readonly<{ vault: AsyncResult.AsyncResult<Snapshot, unknown> }>;
}>;

/** @stability unstable */
export const shownIn = ({ model, queries }: Source): Option.Option<Showing> =>
  pipe(
    AsyncResult.value(queries.vault),
    Option.map((snapshot) => showing(model, snapshot)),
  );

export const handExcluded = ({ result, snapshot, view }: Showing): readonly ViewEntry[] => {
  const videoIds = pipe(
    snapshot.overrides,
    Arr.filter(({ decision, viewId }) => decision === "exclude" && viewId === view.viewId),
    Arr.map(({ videoId }) => videoId),
  );
  return pipe(
    result.excluded,
    Arr.filter(({ video }) => videoIds.includes(video.videoId)),
  );
};

export const entriesIn = (showed: Showing): readonly ViewEntry[] => {
  const { model, result } = showed;
  if (model.tab === EXCLUDED) {
    return handExcluded(showed);
  }
  if (model.tab === MATCHED && model.showsPending) {
    return [...result[MATCHED], ...result[PENDING]];
  }
  return result[model.tab];
};
