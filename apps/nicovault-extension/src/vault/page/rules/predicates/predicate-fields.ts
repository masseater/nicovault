import { DecisionModelId } from "@nicovault/schema";
import { Array as Arr, Record, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { ChoiceField, IconButton } from "#/vault/page/controls/index.ts";
import type { Choice } from "#/vault/page/controls/index.ts";

import { BLANK_CRITERION } from "./predicate-draft.ts";
import type { PredicateDraft } from "./predicate-draft.ts";
import { PredicateMessage } from "./predicate-message.ts";

type DialogHtml = Html.H<typeof PredicateMessage.Type>;

type Draft = typeof PredicateDraft.Type;

type Content = View.Content<typeof PredicateMessage.Type>;

/** @hime5 extension.predicate-fields.kinds */
const KINDS: readonly Choice<Draft["kind"]>[] = [
  { value: "noul", label: "はい / いいえ" },
  { value: "choice", label: "どれか 1 つ" },
  { value: "score", label: "段階" },
];

/** @hime5 extension.predicate-fields.models */
const MODELS: readonly Choice<Draft["modelId"]>[] = pipe(
  Record.values(DecisionModelId.enums),
  Arr.map((value) => ({ value, label: value })),
);

/** @hime5 extension.predicate-fields.fewest */
const FEWEST = 2;

/** @hime5 extension.predicate-fields.numbered-from */
const NUMBERED_FROM = 1;

const edited = (draft: Draft): typeof PredicateMessage.Type => PredicateMessage.Edited({ draft });

const withCriterion = (
  draft: Draft,
  place: number,
  change: Partial<Draft["criteria"][number]>,
): typeof PredicateMessage.Type =>
  edited({
    ...draft,
    criteria: pipe(
      draft.criteria,
      Arr.map((criterion, index) => {
        if (index === place) {
          return { ...criterion, ...change };
        }
        return criterion;
      }),
    ),
  });

const CriterionRow = (html: DialogHtml, draft: Draft, place: number): Content => {
  const number = String(place + NUMBERED_FROM);
  const { name, text } = draft.criteria[place] ?? BLANK_CRITERION;
  const kept = pipe(
    draft.criteria,
    Arr.filter((_criterion, index) => index !== place),
  );
  return html.li
    .class("criterion")
    .key(number)
    .children(
      draft.kind === "score" && html.span.class("criterion-level").children(String(place)),
      draft.kind === "choice" &&
        html.input
          .class("field")
          .attrs({ "aria-label": `選択肢 ${number} の名前`, placeholder: "名前" })
          .value(name)
          .on("input", ({ value }) => withCriterion(draft, place, { name: value })),
      html.input
        .class("field field-grow")
        .attrs({ "aria-label": `${number} の基準`, placeholder: "当てはまる基準" })
        .value(text)
        .on("input", ({ value }) => withCriterion(draft, place, { text: value })),
      IconButton({
        html,
        icon: "close",
        label: `${number} を消す`,
        disabled: draft.criteria.length <= FEWEST,
        onPress: edited({ ...draft, criteria: kept }),
      }),
    );
};

const Criteria = (html: DialogHtml, draft: Draft): readonly Content[] => {
  if (draft.kind === "noul") {
    return [];
  }
  const rows = pipe(
    draft.criteria,
    Arr.map((_criterion, place) => CriterionRow(html, draft, place)),
  );
  return [
    html.ol.class("criteria").children(rows),
    html.button
      .class("adder")
      .attr("type", "button")
      .on("click", edited({ ...draft, criteria: [...draft.criteria, BLANK_CRITERION] }))
      .children("＋ 基準"),
  ];
};

/** @stability experimental */
export const PredicateFields = (html: DialogHtml, draft: Draft): readonly Content[] => [
  html.label.class("form-field").children(
    "名前",
    html.input
      .class("field")
      .attrs({ maxlength: "120", placeholder: "BGM 適性" })
      .value(draft.label)
      .on("input", ({ value }) => edited({ ...draft, label: value })),
  ),
  html.label.class("form-field").children(
    "問い",
    html.textarea
      .class("field")
      .attrs({ rows: "3", maxlength: "1000", placeholder: "作業中に流しても気が散らない音楽か" })
      .value(draft.instructions)
      .on("input", ({ value }) => edited({ ...draft, instructions: value })),
  ),
  html.div.class("form-pair").children(
    html.label.class("form-field").children(
      "答え方",
      ChoiceField({
        html,
        label: "答え方",
        choices: KINDS,
        value: draft.kind,
        onPick: (kind) => edited({ ...draft, kind }),
      }),
    ),
    html.label.class("form-field").children(
      "モデル",
      ChoiceField({
        html,
        label: "モデル",
        choices: MODELS,
        value: draft.modelId,
        onPick: (modelId) => edited({ ...draft, modelId }),
      }),
    ),
  ),
  ...Criteria(html, draft),
];
