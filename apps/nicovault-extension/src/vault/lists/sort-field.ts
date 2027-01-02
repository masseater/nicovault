import type { ViewDefinition } from "@nicovault/schema";

import { ALL_VIDEOS } from "#/vault/catalog/index.ts";
import type { Showing } from "#/vault/catalog/index.ts";
import { ChoiceField } from "#/vault/controls/index.ts";
import type { Choice } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

import { shownIds } from "./arranged.ts";

type Sort = Choice<(typeof ViewDefinition.Type)["sortKey"]>;

/** @hime5 extension.list-header.sorts */
const SORTS: readonly Sort[] = [
  { value: "savedAtDesc", label: "保存が新しい順" },
  { value: "registeredAtDesc", label: "投稿が新しい順" },
  { value: "probabilityDesc", label: "AI の確信が高い順" },
  { value: "viewCountDesc", label: "再生が多い順" },
  { value: "durationAsc", label: "短い順" },
];

/** @hime5 extension.sort-field.own-sorts */
const OWN_SORTS: readonly Sort[] = [...SORTS, { value: "arranged", label: "自分で並べた順" }];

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
