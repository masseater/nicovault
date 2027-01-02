import { Schema } from "effect";

import { NonNegativeInt, Sha256Hex, UnitProbability, VideoId } from "./scalar-schema.ts";

/** @hime5 core.filter-schema.fewest-items */
const FEWEST_ITEMS = 1;

/** @hime5 core.filter-schema.longest-name */
export const LONGEST_NAME = 80;

/** @hime5 core.filter-schema.at-least-one */
const atLeastOne = Schema.isMinLength(FEWEST_ITEMS);

/** @hime5 core.filter-schema.searchable-text-field */
export const SearchableTextField = Schema.Enum({
  title: "title",
  cleanDescription: "cleanDescription",
  ownerName: "ownerName",
  seriesTitle: "seriesTitle",
});

/** @hime5 core.filter-schema.numeric-video-field */
export const NumericVideoField = Schema.Enum({
  durationSec: "durationSec",
  view: "view",
  mylist: "mylist",
  like: "like",
  comment: "comment",
});

/** @hime5 core.filter-schema.date-video-field */
export const DateVideoField = Schema.Enum({ savedAt: "savedAt", registeredAt: "registeredAt" });

/** @hime5 core.filter-schema.expr-leaf */
const ExprLeaf = Schema.Union([
  Schema.TaggedStruct("Tag", {
    mode: Schema.Literals(["exact", "prefix"]),
    value: Schema.NonEmptyString,
    lockedOnly: Schema.Boolean,
  }),
  Schema.TaggedStruct("Text", {
    fields: Schema.Array(SearchableTextField).check(atLeastOne),
    query: Schema.NonEmptyString,
  }),
  Schema.TaggedStruct("NumberRange", {
    field: NumericVideoField,
    min: Schema.NullOr(Schema.Finite),
    max: Schema.NullOr(Schema.Finite),
  }),
  Schema.TaggedStruct("DateRange", {
    field: DateVideoField,
    fromEpochMs: Schema.NullOr(NonNegativeInt),
    toEpochMs: Schema.NullOr(NonNegativeInt),
  }),
  Schema.TaggedStruct("Owner", {
    ownerIds: Schema.Array(Schema.NonEmptyString).check(atLeastOne),
  }),
  Schema.TaggedStruct("HasSeries", { expected: Schema.Boolean }),
]);

/** @hime5 core.filter-schema.expr */
type Expr =
  | typeof ExprLeaf.Type
  | Readonly<{ _tag: "All"; items: readonly Expr[] }>
  | Readonly<{ _tag: "Any"; items: readonly Expr[] }>
  | Readonly<{ _tag: "Not"; item: Expr }>;

const exprOver = (nested: Schema.Codec<Expr>): Schema.Codec<Expr> =>
  Schema.Union([
    Schema.TaggedStruct("All", { items: Schema.Array(nested) }),
    Schema.TaggedStruct("Any", { items: Schema.Array(nested) }),
    Schema.TaggedStruct("Not", { item: nested }),
    ...ExprLeaf.members,
  ]);

/** @hime5 core.filter-schema.deterministic-expr */
export const DeterministicExpr = exprOver(
  Schema.suspend((): Schema.Codec<Expr> => DeterministicExpr),
);

/** @hime5 core.filter-schema.semantic-binding */
export const SemanticBinding = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("noul"),
    predicateHash: Sha256Hex,
    minProb: UnitProbability,
    grayLow: UnitProbability,
  }).check(Schema.makeFilter(({ grayLow, minProb }) => grayLow <= minProb)),
  Schema.Struct({
    kind: Schema.Literal("choice"),
    predicateHash: Sha256Hex,
    acceptedChoices: Schema.Array(Schema.NonEmptyString).check(atLeastOne),
    minConfidence: UnitProbability,
  }),
  Schema.Struct({
    kind: Schema.Literal("score"),
    predicateHash: Sha256Hex,
    minScore: Schema.Finite,
    maxScore: Schema.Finite,
    minConfidence: UnitProbability,
  }).check(Schema.makeFilter(({ minScore, maxScore }) => minScore <= maxScore)),
]);

/** @hime5 core.filter-schema.view-sort-key */
export const ViewSortKey = Schema.Enum({
  savedAtDesc: "savedAtDesc",
  registeredAtDesc: "registeredAtDesc",
  probabilityDesc: "probabilityDesc",
  viewCountDesc: "viewCountDesc",
  durationAsc: "durationAsc",
  arranged: "arranged",
});

/** @hime5 core.filter-schema.view-definition */
export const ViewDefinition = Schema.Struct({
  viewId: Schema.NonEmptyString,
  name: Schema.NonEmptyString.check(Schema.isMaxLength(LONGEST_NAME)),
  order: NonNegativeInt,
  deterministic: DeterministicExpr,
  semantic: Schema.Array(SemanticBinding),
  sortKey: ViewSortKey,
  arrangement: VideoId.pipe(Schema.Array, Schema.optionalKey),
  updatedAt: NonNegativeInt,
});
