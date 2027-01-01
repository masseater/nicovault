import { EXCLUDED, MATCHED, PENDING, VideoId, ViewBucket, ViewDefinition } from "@nicovault/schema";
import type { BundledDecisionTask } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Option, Order, Record, Schema, pipe } from "effect";

import { EMPTY, completed } from "#/vault/conditions/index.ts";
import type { ViewEntry, Evaluated, Snapshot, View } from "#/vault/data/index.ts";
import { ALL_VIDEOS_ID, evaluated, searched } from "#/vault/data/index.ts";

import { Adding, DialogName, DraftView, Notice } from "./page-message.ts";

/** @hime5 extension.page-model.all-videos */
export const ALL_VIDEOS: View = {
  viewId: ALL_VIDEOS_ID,
  name: "すべての動画",
  order: 0,
  deterministic: EMPTY,
  semantic: [],
  sortKey: "savedAtDesc",
  updatedAt: 0,
};

/** @hime5 extension.page-model.home */
export const HOME = "home";

/** @hime5 extension.page-model.judgment-check */
const JudgmentCheck = Schema.Struct({ videoId: Schema.String, predicateHash: Schema.String });

/** @hime5 extension.page-model.page-model */
export const PageModel = Schema.Struct({
  viewId: Schema.String,
  drafts: Schema.Record(Schema.String, DraftView),
  tab: ViewBucket,
  showsPending: Schema.Boolean,
  showsRules: Schema.Boolean,
  searchesHere: Schema.Boolean,
  rerolled: Schema.Int,
  dialog: Schema.OptionFromNullOr(DialogName),
  search: Schema.String,
  selected: Schema.Array(VideoId),
  anchor: Schema.String,
  dropping: Schema.String,
  adding: Schema.OptionFromNullOr(Adding),
  checks: JudgmentCheck.pipe(Schema.Array, Schema.OptionFromNullOr),
  problem: Schema.String,
  notice: Schema.OptionFromNullOr(Notice),
  width: Schema.Finite,
});

/** @hime5 extension.page-model.first-width */
const FIRST_WIDTH = 960;

/** @hime5 extension.page-model.first-model */
export const FIRST_MODEL: typeof PageModel.Type = {
  viewId: HOME,
  drafts: {},
  tab: MATCHED,
  showsPending: false,
  showsRules: false,
  searchesHere: false,
  rerolled: 0,
  dialog: Option.none(),
  search: "",
  selected: [],
  anchor: "",
  dropping: "",
  adding: Option.none(),
  checks: Option.none(),
  problem: "",
  notice: Option.none(),
  width: FIRST_WIDTH,
};

export const checksOf = (
  tasks: readonly (typeof BundledDecisionTask.Type)[],
): readonly (typeof JudgmentCheck.Type)[] =>
  pipe(
    tasks,
    Arr.flatMap(({ hashes, videoId }) =>
      pipe(
        Record.values(hashes),
        Arr.map((predicateHash) => ({ videoId, predicateHash })),
      ),
    ),
  );

export const evaluable: (view: View) => View = Fn.memoize((view: View) => ({
  ...view,
  deterministic: pipe(
    completed(view.deterministic),
    Option.getOrElse(() => EMPTY),
  ),
}));

export const sortedViews = ({ views }: Snapshot): readonly View[] =>
  pipe(
    views,
    Arr.sortWith(({ order }) => order, Order.Number),
  );

const decodeView = Schema.decodeUnknownOption(ViewDefinition);

export const savable = (view: View): Option.Option<View> =>
  pipe(
    Option.some(evaluable(view)),
    Option.filter(({ viewId }) => viewId !== ALL_VIDEOS.viewId),
    Option.filter((checked) => Option.isSome(decodeView(checked))),
  );

export const unsaved = ({
  drafts,
}: Pick<typeof PageModel.Type, "drafts">): readonly (typeof ViewDefinition.Type)[] =>
  pipe(drafts, Record.values, Arr.map(savable), Arr.getSomes);

export const withUnsaved = (
  model: Pick<typeof PageModel.Type, "drafts">,
  views: readonly (typeof ViewDefinition.Type)[],
): readonly (typeof ViewDefinition.Type)[] =>
  pipe(
    views,
    Arr.map((view) =>
      pipe(
        unsaved(model),
        Arr.findFirst(({ viewId }) => viewId === view.viewId),
        Option.match({
          onNone: () => view,
          onSome: (draft) => ({ ...draft, order: view.order }),
        }),
      ),
    ),
  );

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

/** @hime5 extension.page-model.showing */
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

/** @hime5 extension.page-model.next-order */
const NEXT_ORDER = 1;

export const blankView = ({ views }: Snapshot): View => ({
  ...ALL_VIDEOS,
  name: "新しいリスト",
  order: views.length + NEXT_ORDER,
});

/** @hime5 extension.page-model.past-end */
const PAST_END = 1;

const placeOf = (entries: readonly ViewEntry[], videoId: string): Option.Option<number> =>
  pipe(
    entries,
    Arr.findFirstIndex(({ video }) => video.videoId === videoId),
  );

const between = (
  entries: readonly ViewEntry[],
  anchor: string,
  videoId: string,
): readonly string[] =>
  pipe(
    Option.all([placeOf(entries, anchor), placeOf(entries, videoId)]),
    Option.map(([from, to]) =>
      pipe(
        entries,
        Arr.take(Math.max(from, to) + PAST_END),
        Arr.drop(Math.min(from, to)),
        Arr.map(({ video }) => video.videoId),
      ),
    ),
    Option.getOrElse(() => [videoId]),
  );

export const toggledIn = (
  showed: Showing,
  { isRange, videoId }: Readonly<{ videoId: string; isRange: boolean }>,
): readonly string[] => {
  const { anchor, selected } = showed.model;
  if (isRange && anchor !== "") {
    const range = between(entriesIn(showed), anchor, videoId);
    return pipe(selected, Arr.union(range));
  }
  if (selected.includes(videoId)) {
    return pipe(selected, Arr.difference([videoId]));
  }
  return [...selected, videoId];
};

export const allIn = (showed: Showing): readonly string[] =>
  pipe(
    entriesIn(showed),
    Arr.map(({ video }) => video.videoId),
  );

/** @hime5 extension.page-model.dragged */
export const DRAGGED = "application/x-nicovault-videos";
