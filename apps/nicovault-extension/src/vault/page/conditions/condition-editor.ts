import { DateVideoField, NumericVideoField, SearchableTextField } from "@nicovault/schema";
import { Array as Arr, Option, Predicate, Record, pipe } from "effect";
import type { Html } from "effect/ui/html";

import { ChoiceField, IconButton, pressed } from "#/vault/page/controls/index.ts";
import type { Choice } from "#/vault/page/controls/index.ts";

import {
  addRow,
  bare,
  isGroup,
  isNot,
  negated,
  removeRow,
  replaceRow,
  rooted,
} from "./edit-expr.ts";
import type { Expr, Place } from "./edit-expr.ts";
import { TAG_SUGGESTIONS, leafFields } from "./leaf-fields.ts";
import type { Editing } from "./leaf-fields.ts";
import { poolOf } from "./pool.ts";

type Box<Msg> = ReturnType<Html.H<Msg>["div"]["attr"]>;

/** @hime5 extension.condition-editor.group-tag */
type GroupTag = "All" | "Any";

/** @hime5 extension.condition-editor.joins */
const JOINS: readonly Choice<GroupTag>[] = [
  { value: "All", label: "すべて満たす" },
  { value: "Any", label: "どれかを満たす" },
];

/** @hime5 extension.condition-editor.unlimited */
const UNLIMITED = Option.getOrNull(Option.none<number>());

/** @hime5 extension.condition-editor.starters */
const STARTERS = {
  Tag: { _tag: "Tag", mode: "exact", value: "", lockedOnly: false },
  Text: {
    _tag: "Text",
    fields: [SearchableTextField.enums.title, SearchableTextField.enums.cleanDescription],
    query: "",
  },
  NumberRange: {
    _tag: "NumberRange",
    field: NumericVideoField.enums.durationSec,
    min: UNLIMITED,
    max: UNLIMITED,
  },
  DateRange: {
    _tag: "DateRange",
    field: DateVideoField.enums.savedAt,
    fromEpochMs: UNLIMITED,
    toEpochMs: UNLIMITED,
  },
  Owner: { _tag: "Owner", ownerIds: [] },
  HasSeries: { _tag: "HasSeries", expected: true },
  Any: { _tag: "Any", items: [] },
} as const satisfies Readonly<Record<string, Expr>>;

type Kind = keyof typeof STARTERS;

/** @hime5 extension.condition-editor.kind-names */
const KIND_NAMES: Readonly<Record<Expr["_tag"], string>> = {
  Tag: "タグ",
  Text: "文字",
  NumberRange: "数値",
  DateRange: "期間",
  Owner: "投稿者",
  HasSeries: "シリーズ",
  Any: "グループ",
  All: "グループ",
  Not: "除外",
};

/** @hime5 extension.condition-editor.unpicked */
const UNPICKED = "";

/** @hime5 extension.condition-editor.kinds */
const KINDS: readonly Choice<Kind>[] = pipe(
  Record.keys(STARTERS),
  Arr.map((kind) => ({ value: kind, label: KIND_NAMES[kind] })),
);

/** @hime5 extension.condition-editor.nested-label */
const NESTED_LABEL = "＋ 条件";

/** @hime5 extension.condition-editor.top */
const TOP: readonly number[] = [];

/** @hime5 extension.condition-editor.joinable */
const JOINABLE = 2;

/** @stability experimental */
export type TreeEditing<Msg> = Editing<Msg> & Readonly<{ root: Expr; adder: string }>;

const Adder = <Msg>(
  { adder, html, onChange, root }: TreeEditing<Msg>,
  group: readonly number[],
): ReturnType<Html.H<Msg>["select"]["attr"]> => {
  const label = Arr.match(group, { onEmpty: () => adder, onNonEmpty: () => NESTED_LABEL });
  const choices: readonly Choice<Kind | typeof UNPICKED>[] = [{ value: UNPICKED, label }, ...KINDS];
  return ChoiceField({
    html,
    label: "条件を足す",
    choices,
    value: UNPICKED,
    onPick: (kind) => {
      if (kind === UNPICKED) {
        return onChange(root);
      }
      return onChange(addRow(root, group, STARTERS[kind]));
    },
  }).class("adder");
};

const JoinField = <Msg>({
  group,
  html,
  onChange,
}: Readonly<{
  html: Html.H<Msg>;
  group: ReturnType<typeof rooted>;
  onChange: (expr: Expr) => NoInfer<Msg>;
}>): ReturnType<Html.H<Msg>["select"]["attr"]> => {
  const { _tag: current } = group;
  return ChoiceField({
    html,
    label: "条件のつなぎ方",
    choices: JOINS,
    value: current,
    onPick: (join) => onChange({ ...group, _tag: join }),
  });
};

type DrawRow<Msg> = (editing: TreeEditing<Msg>, place: Place, row: Expr) => Box<Msg>;

const GroupItems = <Msg>(
  editing: TreeEditing<Msg>,
  { items, path }: Readonly<{ items: readonly Expr[]; path: readonly number[] }>,
  drawRow: DrawRow<Msg>,
): Box<Msg> => {
  const rows = pipe(
    items,
    Arr.map((item, row) => drawRow(editing, { group: path, row }, item)),
  );
  return editing.html.div.class("conditions").children(...rows, Adder(editing, path));
};

const rowFields = <Msg>(
  editing: TreeEditing<Msg>,
  { place, row }: Readonly<{ place: Place; row: Expr }>,
  drawRow: DrawRow<Msg>,
): readonly Box<Msg>[] => {
  const { html, onChange, root } = editing;
  const inner = bare(row);
  const change = (next: Expr): NoInfer<Msg> => {
    const changed = negated(next, isNot(row));
    return onChange(replaceRow(root, place, changed));
  };
  if (isGroup(inner)) {
    const path = [...place.group, place.row];
    return [
      html.div
        .class("group")
        .children(
          JoinField({ html, group: inner, onChange: change }),
          GroupItems(editing, { items: inner.items, path }, drawRow),
        ),
    ];
  }
  if (Predicate.isTagged(inner, "Not")) {
    return [];
  }
  return [html.div.class("leaf").children(leafFields({ ...editing, onChange: change }, inner))];
};

const Row = <Msg>(editing: TreeEditing<Msg>, place: Place, row: Expr): Box<Msg> => {
  const { html, onChange, root } = editing;
  const { _tag: kind } = bare(row);
  const name = KIND_NAMES[kind];
  const isExcluded = isNot(row);
  const flipped = pipe(negated(row, !isExcluded), (next) => replaceRow(root, place, next));
  const removed = onChange(removeRow(root, place));
  return html.div
    .class("condition", isExcluded && "condition-excluded")
    .key(String(place.row))
    .attrs({ role: "group", "aria-label": name })
    .children(
      html.span.class("condition-name").children(name),
      ...rowFields(editing, { place, row }, Row),
      html.button
        .class("negate")
        .attrs({ type: "button", "aria-pressed": pressed(isExcluded) })
        .on("click", onChange(flipped))
        .children("除く"),
      IconButton({ html, icon: "close", label: `${name}の条件を消す`, onPress: removed }),
    );
};

/** @stability experimental */
export const ConditionEditor = <Msg>({
  videos,
  ...wanted
}: Omit<TreeEditing<Msg>, "pool"> &
  Readonly<{ videos: Parameters<typeof poolOf>[0] }>): Box<Msg> => {
  const pool = poolOf(videos);
  const { html, onChange } = wanted;
  const root = rooted(wanted.root);
  const editing = { ...wanted, pool, root };
  const suggestions = pipe(
    pool.tags,
    Arr.map((tag) => html.option.key(tag).attr("value", tag)),
  );
  return html.div
    .class("condition-editor")
    .children(
      html.datalist.attr("id", TAG_SUGGESTIONS).children(suggestions),
      root.items.length >= JOINABLE && JoinField({ html, group: root, onChange }),
      GroupItems(editing, { items: root.items, path: TOP }, Row),
    );
};
