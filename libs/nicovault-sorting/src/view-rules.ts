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
  sortKey: "savedAtDesc",
  updatedAt: NEVER,
});

export const hasNoRules = ({
  deterministic,
  semantic,
}: Pick<View, "deterministic" | "semantic">): boolean =>
  Arr.isReadonlyArrayEmpty(semantic) &&
  (Predicate.isTagged(deterministic, "All") || Predicate.isTagged(deterministic, "Any")) &&
  Arr.isReadonlyArrayEmpty(deterministic.items);
