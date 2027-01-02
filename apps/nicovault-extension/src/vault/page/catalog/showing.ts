import { EXCLUDED, MATCHED, PENDING, PlacingDecision } from "@nicovault/schema";
import { evaluateView, isManual, searchEvaluated } from "@nicovault/sorting";
import { Array as Arr, Option, Order, Record, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { PageModel } from "#/vault/page/session/index.ts";

import { ALL_VIDEOS, storable } from "./views.ts";
import type { Snapshot, View } from "./views.ts";

type Model = typeof PageModel.Type;

type Evaluated = ReturnType<typeof evaluateView>;

export type ViewEntry = Evaluated["matched"][number];

/** @hime5 extension.showing.sources */
type Sources = Readonly<{ model: Model; snapshot: Snapshot }>;

const viewOf = ({ model, snapshot }: Sources, viewId: string): View =>
  pipe(
    Record.get(model.drafts, viewId),
    Option.orElse(() =>
      pipe(
        snapshot.views,
        Arr.findFirst((view) => view.viewId === viewId),
      ),
    ),
    Option.getOrElse(() => ALL_VIDEOS),
  );

const shownView = (sources: Sources): View => {
  const { search, searchesHere, viewId } = sources.model;
  if (search !== "" && !searchesHere) {
    return ALL_VIDEOS;
  }
  return viewOf(sources, viewId);
};

const handExcluded = (
  { overrides }: Snapshot,
  { viewId }: View,
  { excluded }: Evaluated,
): readonly ViewEntry[] => {
  const videoIds = new Set(
    pipe(
      overrides,
      Arr.filter(
        (known) => known.decision === PlacingDecision.enums.exclude && known.viewId === viewId,
      ),
      Arr.map(({ videoId }) => videoId),
    ),
  );
  return pipe(
    excluded,
    Arr.filter(({ video }) => videoIds.has(video.videoId)),
  );
};

const entriesIn = ({ showsPending, tab }: Model, result: Evaluated): readonly ViewEntry[] => {
  if (tab === MATCHED && showsPending) {
    return [...result[MATCHED], ...result[PENDING]];
  }
  return result[tab];
};

/** @hime5 extension.showing.showing */
export type Showing = Sources &
  Readonly<{
    view: View;
    isManual: boolean;
    lists: readonly View[];
    whole: Evaluated;
    result: Evaluated;
    entries: readonly ViewEntry[];
  }>;

export const showing = (sources: Sources): Showing => {
  const { model, snapshot } = sources;
  const view = shownView(sources);
  const whole = evaluateView(snapshot, storable(view));
  const found = searchEvaluated(snapshot, whole, model.search);
  const result = { ...found, [EXCLUDED]: handExcluded(snapshot, view, found) };
  const lists = pipe(
    snapshot.views,
    Arr.sortWith(({ order }) => order, Order.Number),
  );
  return {
    ...sources,
    view,
    isManual: isManual(storable(view)),
    lists,
    whole,
    result,
    entries: entriesIn(model, result),
  };
};

/** @stability unstable */
export const shownIn = ({
  model,
  queries,
}: Readonly<{
  model: Model;
  queries: Readonly<{ vault: AsyncResult.AsyncResult<Snapshot, unknown> }>;
}>): Option.Option<Showing> =>
  pipe(
    AsyncResult.value(queries.vault),
    Option.map((snapshot) => showing({ model, snapshot })),
  );

export const listIn = (
  sources: Sources,
  viewId: string,
  search = "",
): Readonly<{ view: View; matched: readonly ViewEntry[] }> => {
  const { snapshot } = sources;
  const view = viewOf(sources, viewId);
  const { matched } = searchEvaluated(snapshot, evaluateView(snapshot, storable(view)), search);
  return { view, matched };
};
