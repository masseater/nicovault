import { DateVideoField, NumericVideoField, SearchableTextField } from "@nicovault/schema";
import { Array as Arr, Match, Option, Record, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { ChoiceField, IconButton } from "#/vault/page/controls/index.ts";
import type { Choice } from "#/vault/page/controls/index.ts";
import { DAY_FORMAT, clockText } from "#/vault/page/shown-values.ts";

import type { Expr } from "./edit-expr.ts";
import type { Pool } from "./pool.ts";
import { clockSeconds, countOf, dayEnd, dayStart } from "./range-text.ts";

type Leaf<Tag extends Expr["_tag"]> = Extract<Expr, { _tag: Tag }>;

/** @stability experimental */
export type Editing<Msg> = Readonly<{
  html: Html.H<Msg>;
  pool: Pool;
  onChange: (expr: Expr) => NoInfer<Msg>;
}>;

type Fields<Msg> = readonly View.Content<Msg>[];

/** @hime5 extension.leaf-fields.tag-suggestions */
export const TAG_SUGGESTIONS = "known-tags";

/** @hime5 extension.leaf-fields.tag-modes */
const TAG_MODES: readonly Choice<Leaf<"Tag">["mode"]>[] = [
  { value: "exact", label: "と一致" },
  { value: "prefix", label: "で始まる" },
];

/** @hime5 extension.leaf-fields.text-fields */
const TEXT_FIELDS: readonly Choice<Leaf<"Text">["fields"][number]>[] = [
  { value: SearchableTextField.enums.title, label: "タイトル" },
  { value: SearchableTextField.enums.cleanDescription, label: "説明文" },
  { value: SearchableTextField.enums.ownerName, label: "投稿者" },
  { value: SearchableTextField.enums.seriesTitle, label: "シリーズ" },
];

/** @hime5 extension.leaf-fields.number-fields */
const NUMBER_FIELDS: readonly Choice<Leaf<"NumberRange">["field"]>[] = [
  { value: NumericVideoField.enums.durationSec, label: "長さ" },
  { value: NumericVideoField.enums.view, label: "再生" },
  { value: NumericVideoField.enums.mylist, label: "マイリスト" },
  { value: NumericVideoField.enums.like, label: "いいね" },
  { value: NumericVideoField.enums.comment, label: "コメント" },
];

/** @hime5 extension.leaf-fields.date-fields */
const DATE_FIELDS: readonly Choice<Leaf<"DateRange">["field"]>[] = [
  { value: DateVideoField.enums.savedAt, label: "保存日" },
  { value: DateVideoField.enums.registeredAt, label: "投稿日" },
];

/** @hime5 extension.leaf-fields.series-choices */
const SERIES_CHOICES: readonly Choice<"yes" | "no">[] = [
  { value: "yes", label: "あり" },
  { value: "no", label: "なし" },
];

/** @hime5 extension.leaf-fields.nobody */
const NOBODY = "";

const CheckField = <Msg>({
  checked,
  html,
  label,
  onToggle,
}: Readonly<{
  html: Html.H<Msg>;
  label: string;
  checked: boolean;
  onToggle: (checked: boolean) => NoInfer<Msg>;
}>): ReturnType<Html.H<Msg>["label"]["attr"]> =>
  html.label.class("check").children(
    html.input
      .attr("type", "checkbox")
      .checked(checked)
      .on("change", (input) => onToggle(input.checked)),
    label,
  );

const tagFields = <Msg>({ html, onChange }: Editing<Msg>, leaf: Leaf<"Tag">): Fields<Msg> => [
  html.input
    .class("field field-wide")
    .attrs({ "aria-label": "タグ", list: TAG_SUGGESTIONS, placeholder: "VOCALOID" })
    .value(leaf.value)
    .on("input", ({ value }) => onChange({ ...leaf, value })),
  ChoiceField({
    html,
    label: "タグの比べ方",
    choices: TAG_MODES,
    value: leaf.mode,
    onPick: (mode) => onChange({ ...leaf, mode }),
  }),
  CheckField({
    html,
    label: "ロックのみ",
    checked: leaf.lockedOnly,
    onToggle: (lockedOnly) => onChange({ ...leaf, lockedOnly }),
  }),
];

const textFields = <Msg>({ html, onChange }: Editing<Msg>, leaf: Leaf<"Text">): Fields<Msg> => [
  html.input
    .class("field field-wide")
    .attrs({ type: "search", "aria-label": "文字" })
    .value(leaf.query)
    .on("input", ({ value }) => onChange({ ...leaf, query: value })),
  ...pipe(
    TEXT_FIELDS,
    Arr.map(({ label, value }) =>
      CheckField({
        html,
        label,
        checked: leaf.fields.includes(value),
        onToggle: (isWanted) => {
          const others = pipe(leaf.fields, Arr.difference([value]));
          if (isWanted) {
            return onChange({ ...leaf, fields: [...others, value] });
          }
          return onChange({ ...leaf, fields: others });
        },
      }).key(value),
    ),
  ),
];

const BoundField = <Msg>({
  html,
  label,
  onSet,
  shown,
  type,
}: Readonly<{
  html: Html.H<Msg>;
  label: string;
  type: "text" | "date";
  shown: string;
  onSet: (text: string) => NoInfer<Msg>;
}>): ReturnType<Html.H<Msg>["input"]["attr"]> =>
  html.input
    .class("field field-bound")
    .attrs({ type, "aria-label": label, inputmode: "numeric", value: shown })
    .key(`${label}:${shown}`)
    .on("change", ({ value }) => onSet(value));

const shownBy = (format: (value: number) => string, value: number | null): string =>
  pipe(Option.fromNullOr(value), Option.match({ onNone: () => "", onSome: format }));

const numberFields = <Msg>(
  { html, onChange }: Editing<Msg>,
  leaf: Leaf<"NumberRange">,
): Fields<Msg> => {
  const isClock = leaf.field === NumericVideoField.enums.durationSec;
  const [format, parse] = Match.value(isClock).pipe(
    Match.when(true, () => [clockText, clockSeconds] as const),
    Match.when(false, () => [String, countOf] as const),
    Match.exhaustive,
  );
  return [
    ChoiceField({
      html,
      label: "数値の種類",
      choices: NUMBER_FIELDS,
      value: leaf.field,
      onPick: (field) => onChange({ ...leaf, field }),
    }),
    BoundField({
      html,
      label: "下限",
      type: "text",
      shown: shownBy(format, leaf.min),
      onSet: (text) => onChange({ ...leaf, min: Option.getOrNull(parse(text)) }),
    }),
    html.span("〜"),
    BoundField({
      html,
      label: "上限",
      type: "text",
      shown: shownBy(format, leaf.max),
      onSet: (text) => onChange({ ...leaf, max: Option.getOrNull(parse(text)) }),
    }),
  ];
};

const dateFields = <Msg>(
  { html, onChange }: Editing<Msg>,
  leaf: Leaf<"DateRange">,
): Fields<Msg> => [
  ChoiceField({
    html,
    label: "日付の種類",
    choices: DATE_FIELDS,
    value: leaf.field,
    onPick: (field) => onChange({ ...leaf, field }),
  }),
  BoundField({
    html,
    label: "開始日",
    type: "date",
    shown: shownBy((epochMs) => DAY_FORMAT.format(epochMs), leaf.fromEpochMs),
    onSet: (day) => onChange({ ...leaf, fromEpochMs: Option.getOrNull(dayStart(day)) }),
  }),
  html.span("〜"),
  BoundField({
    html,
    label: "終了日",
    type: "date",
    shown: shownBy((epochMs) => DAY_FORMAT.format(epochMs), leaf.toEpochMs),
    onSet: (day) => onChange({ ...leaf, toEpochMs: Option.getOrNull(dayEnd(day)) }),
  }),
];

const ownerFields = <Msg>(
  { html, onChange, pool }: Editing<Msg>,
  leaf: Leaf<"Owner">,
): Fields<Msg> => {
  const names = pipe(
    pool.owners,
    Arr.map(({ name, ownerId }) => [ownerId, name] as const),
    Record.fromEntries,
  );
  const others = pipe(
    pool.owners,
    Arr.filter(({ ownerId }) => !leaf.ownerIds.includes(ownerId)),
    Arr.map(({ name, ownerId }) => ({ value: ownerId, label: name })),
  );
  return [
    ...pipe(
      leaf.ownerIds,
      Arr.map((ownerId) => {
        const name = names[ownerId] ?? ownerId;
        const ownerIds = pipe(leaf.ownerIds, Arr.difference([ownerId]));
        return html.span
          .class("token")
          .key(ownerId)
          .children(
            name,
            IconButton({
              html,
              icon: "close",
              label: `${name}を外す`,
              onPress: onChange({ ...leaf, ownerIds }),
            }),
          );
      }),
    ),
    ChoiceField({
      html,
      label: "投稿者を足す",
      choices: [{ value: NOBODY, label: "投稿者を足す" }, ...others],
      value: NOBODY,
      onPick: (ownerId) => onChange({ ...leaf, ownerIds: [...leaf.ownerIds, ownerId] }),
    }),
  ];
};

const seriesFields = <Msg>(
  { html, onChange }: Editing<Msg>,
  leaf: Leaf<"HasSeries">,
): Fields<Msg> => {
  const [yes, no] = SERIES_CHOICES;
  return [
    ChoiceField({
      html,
      label: "シリーズの有無",
      choices: SERIES_CHOICES,
      value: pipe(
        Option.fromNullishOr(yes),
        Option.filter(() => leaf.expected),
        Option.orElse(() => Option.fromNullishOr(no)),
        Option.match({ onNone: () => "no", onSome: ({ value }) => value }),
      ),
      onPick: (picked) => onChange({ ...leaf, expected: picked === "yes" }),
    }),
  ];
};

/** @stability experimental */
export const leafFields = <Msg>(
  editing: Editing<Msg>,
  leaf: Exclude<Expr, { _tag: "All" | "Any" | "Not" }>,
): Fields<Msg> =>
  Match.value(leaf).pipe(
    Match.withReturnType<Fields<Msg>>(),
    Match.tagsExhaustive({
      Tag: (tag) => tagFields(editing, tag),
      Text: (text) => textFields(editing, text),
      NumberRange: (range) => numberFields(editing, range),
      DateRange: (range) => dateFields(editing, range),
      Owner: (owner) => ownerFields(editing, owner),
      HasSeries: (series) => seriesFields(editing, series),
    }),
  );
