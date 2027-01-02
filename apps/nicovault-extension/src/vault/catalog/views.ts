import type { VaultSnapshot, ViewDefinition } from "@nicovault/schema";
import { blankView, hasNoRules } from "@nicovault/sorting";
import { Array as Arr, Function as Fn, Option, Order, pipe } from "effect";

import { EMPTY, completed } from "#/vault/conditions/index.ts";

export type Snapshot = typeof VaultSnapshot.Type;

export type View = typeof ViewDefinition.Type;

/** @hime5 extension.views.all-videos */
export const ALL_VIDEOS: View = blankView({ viewId: "all", name: "すべての動画", order: 0 });

export const isManual = (view: View): boolean =>
  view.viewId !== ALL_VIDEOS.viewId && hasNoRules(view);

/** @hime5 extension.views.evaluable */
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

/** @hime5 extension.views.next-order */
const NEXT_ORDER = 1;

export const untitledView = ({ views }: Snapshot): View => ({
  ...ALL_VIDEOS,
  name: "新しいリスト",
  order: views.length + NEXT_ORDER,
});
