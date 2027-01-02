import { ViewSortKey } from "@nicovault/schema";
import type { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Predicate } from "effect";

type View = typeof ViewDefinition.Type;

/** @hime5 sorting.view-rules.never */
const NEVER = 0;

export const blankView = ({
  name,
  order,
  viewId,
}: Pick<View, "viewId" | "name" | "order">): View => ({
  viewId,
  name,
  order,
  deterministic: { _tag: "All", items: [] },
  semantic: [],
  sortKey: ViewSortKey.enums.savedAtDesc,
  updatedAt: NEVER,
});

const hasNoRules = ({
  deterministic,
  semantic,
}: Pick<View, "deterministic" | "semantic">): boolean =>
  Arr.isReadonlyArrayEmpty(semantic) &&
  (Predicate.isTagged(deterministic, "All") || Predicate.isTagged(deterministic, "Any")) &&
  Arr.isReadonlyArrayEmpty(deterministic.items);

/** @hime5 sorting.view-rules.all-videos */
const ALL_VIDEOS = blankView({ viewId: "all", name: "すべての動画", order: 0 });

export const allVideos = (): View => ALL_VIDEOS;

export const isManual = (view: View): boolean =>
  view.viewId !== ALL_VIDEOS.viewId && hasNoRules(view);
