import { ViewSortKey } from "@nicovault/schema";

import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { ChoiceField } from "#/vault/page/controls/index.ts";
import type { Choice } from "#/vault/page/controls/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { shownIds } from "./arranging/index.ts";

type Sort = Choice<typeof ViewSortKey.Type>;

/** @hime5 extension.list-header.sorts */
const SORTS: readonly Sort[] = [
  { value: ViewSortKey.enums.savedAtDesc, label: "保存が新しい順" },
  { value: ViewSortKey.enums.registeredAtDesc, label: "投稿が新しい順" },
  { value: ViewSortKey.enums.probabilityDesc, label: "AI の確信が高い順" },
  { value: ViewSortKey.enums.viewCountDesc, label: "再生が多い順" },
  { value: ViewSortKey.enums.durationAsc, label: "短い順" },
];

/** @hime5 extension.sort-field.own-sorts */
const OWN_SORTS: readonly Sort[] = [
  ...SORTS,
  { value: ViewSortKey.enums.arranged, label: "自分で並べた順" },
];

const sortsFor = ({ view }: Showing): readonly Sort[] => {
  if (view.viewId === ALL_VIDEOS.viewId) {
    return SORTS;
  }
  return OWN_SORTS;
};

/** @stability experimental */
export const SortField = (html: PageHtml, showed: Showing): Content => {
  const { view } = showed;
  const arrangement = view.arrangement ?? shownIds(showed);
  return ChoiceField({
    html,
    label: "並び順",
    choices: sortsFor(showed),
    value: view.sortKey,
    onPick: (sortKey) => PageMessage.EditedView({ view: { ...view, sortKey, arrangement } }),
  });
};
