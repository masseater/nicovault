import type { DeterministicExpr, VideoRecord } from "@nicovault/schema";
import { Array as Arr, Match, Number as Num, Predicate, String as Str, pipe } from "effect";

import { foldText } from "./fold-text.ts";

type Expr<Tag extends (typeof DeterministicExpr.Type)["_tag"]> = Extract<
  typeof DeterministicExpr.Type,
  { _tag: Tag }
>;

/** @hime5 sorting.evaluate-expr.searchable */
export type Searchable = Readonly<{
  video: typeof VideoRecord.Type;
  texts: Readonly<Record<Expr<"Text">["fields"][number], string>>;
  numbers: Readonly<Record<Expr<"NumberRange">["field"], number>>;
  dates: Readonly<Record<Expr<"DateRange">["field"], number>>;
  lockedTags: readonly string[];
}>;

export const searchableVideo = (video: typeof VideoRecord.Type): Searchable => ({
  video,
  texts: {
    title: foldText(video.title),
    cleanDescription: foldText(video.cleanDescription),
    ownerName: foldText(video.ownerName ?? ""),
    seriesTitle: foldText(video.seriesTitle ?? ""),
  },
  numbers: { ...video.counts, durationSec: video.durationSec },
  dates: { savedAt: video.savedAt, registeredAt: Date.parse(video.registeredAt) },
  lockedTags: pipe(
    video.tags,
    Arr.filter(({ isLocked }) => isLocked),
    Arr.map(({ name }) => foldText(name)),
  ),
});

/** @hime5 sorting.evaluate-expr.range */
type Range = Readonly<{ from: number | null; to: number | null }>;

const within = ({ from, to }: Range): Predicate.Predicate<number> =>
  Num.between({
    minimum: from ?? Number.NEGATIVE_INFINITY,
    maximum: to ?? Number.POSITIVE_INFINITY,
  });

type TagMode = Extract<typeof DeterministicExpr.Type, { _tag: "Tag" }>["mode"];

const tagText =
  (mode: TagMode, wanted: string): Predicate.Predicate<string> =>
  (tag) =>
    tag === wanted || (mode === "prefix" && Str.startsWith(wanted)(tag));

const tagsOf = ({ lockedTags, video }: Searchable, lockedOnly: boolean): readonly string[] => {
  if (lockedOnly) {
    return lockedTags;
  }
  return video.tagNames;
};

export const matcherOf: (expr: typeof DeterministicExpr.Type) => Predicate.Predicate<Searchable> =
  Match.type<typeof DeterministicExpr.Type>().pipe(
    Match.withReturnType<Predicate.Predicate<Searchable>>(),
    Match.tagsExhaustive({
      All: ({ items }) => {
        const matchers = pipe(items, Arr.map(matcherOf));
        return (searchable) =>
          pipe(
            matchers,
            Arr.every((matches) => matches(searchable)),
          );
      },
      Any: ({ items }) => {
        const matchers = pipe(items, Arr.map(matcherOf));
        return (searchable) =>
          pipe(
            matchers,
            Arr.some((matches) => matches(searchable)),
          );
      },
      Not: ({ item }) => Predicate.not(matcherOf(item)),
      Tag: ({ lockedOnly, mode, value }) => {
        const matches = tagText(mode, foldText(value));
        return (searchable) => pipe(tagsOf(searchable, lockedOnly), Arr.some(matches));
      },
      Text: ({ fields, query }) => {
        const contains = Str.includes(foldText(query));
        return ({ texts }) =>
          pipe(
            fields,
            Arr.some((field) => contains(texts[field])),
          );
      },
      NumberRange: ({ field, max, min }) => {
        const matches = within({ from: min, to: max });
        return ({ numbers }) => matches(numbers[field]);
      },
      DateRange: ({ field, fromEpochMs, toEpochMs }) => {
        const matches = within({ from: fromEpochMs, to: toEpochMs });
        return ({ dates }) => matches(dates[field]);
      },
      Owner:
        ({ ownerIds }) =>
        ({ video }) =>
          ownerIds.includes(video.ownerId ?? ""),
      HasSeries:
        ({ expected }) =>
        ({ video }) =>
          Predicate.isNotNull(video.seriesId) === expected,
    }),
  );
