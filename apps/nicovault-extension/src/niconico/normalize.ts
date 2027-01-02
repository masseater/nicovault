import type { VideoRecord } from "@nicovault/schema";
import { foldText } from "@nicovault/sorting";
import { Array as Arr, DateTime, Option, flow, pipe } from "effect";

import { cleanDescriptionOf } from "./clean-text.ts";
import type { SourceItem, Named, Series, Thumbnail, WatchPayload } from "./payload.ts";

/** @hime5 sorting.normalize.unknown-duration */
const UNKNOWN_DURATION = 0;

/** @hime5 sorting.normalize.first-epoch */
const FIRST_EPOCH = 0;

const thumbnailOf = ({
  largeUrl,
  middleUrl,
  url,
}: Readonly<Partial<Record<keyof typeof Thumbnail.Type, string | null | undefined>>>): string =>
  largeUrl ?? middleUrl ?? url ?? "";

/** @hime5 sorting.normalize.uncounted */
const UNCOUNTED: (typeof VideoRecord.Type)["counts"] = { view: 0, comment: 0, mylist: 0, like: 0 };

const ownerOf = (
  owner: typeof Named.Type | null | undefined,
): Pick<typeof VideoRecord.Type, "ownerId" | "ownerName"> => {
  const known = Option.fromNullishOr(owner);
  return {
    ownerId: pipe(
      known,
      Option.flatMap(({ id }) => Option.fromNullOr(id)),
      Option.map(String),
      Option.getOrNull,
    ),
    ownerName: pipe(
      known,
      Option.flatMap(({ name, nickname }) => Option.fromNullishOr(nickname ?? name)),
      Option.getOrNull,
    ),
  };
};

const seriesOf = (
  series: Option.Option<typeof Series.Type>,
): Pick<typeof VideoRecord.Type, "seriesId" | "seriesTitle"> => ({
  seriesId: pipe(
    series,
    Option.map(({ id }) => String(id)),
    Option.getOrNull,
  ),
  seriesTitle: pipe(
    series,
    Option.map(({ title }) => title),
    Option.getOrNull,
  ),
});

const epochOf = (date: string | null | undefined): Option.Option<number> =>
  pipe(
    Option.fromNullishOr(date),
    Option.map((text) => Date.parse(text)),
    Option.filter((epoch) => epoch >= FIRST_EPOCH),
  );

const dateOf = (date: string | null | undefined, at: number): string =>
  pipe(
    Option.fromNullishOr(date),
    Option.filter((text) => Option.isSome(epochOf(text))),
    Option.getOrElse(() => DateTime.formatIso(DateTime.makeUnsafe(at))),
  );

const tagNamesOf: (tags: (typeof VideoRecord.Type)["tags"]) => readonly string[] = flow(
  Arr.map(({ name }) => foldText(name)),
  Arr.dedupe,
);

export const recordFromWatch = ({
  at,
  series,
  watch: { channel, genre, owner, tag, video },
}: Readonly<{
  watch: typeof WatchPayload.Type;
  series: Option.Option<typeof Series.Type>;
  at: number;
}>): typeof VideoRecord.Type => ({
  videoId: video.id,
  savedAt: at,
  updatedAt: at,
  title: video.title,
  cleanDescription: cleanDescriptionOf(video.description),
  rawDescription: video.description,
  tags: tag.items,
  tagNames: tagNamesOf(tag.items),
  ...ownerOf(owner ?? channel),
  ...seriesOf(series),
  genreKey: pipe(
    Option.fromNullishOr(genre),
    Option.map(({ key }) => key),
    Option.getOrNull,
  ),
  durationSec: video.duration,
  registeredAt: dateOf(video.registeredAt, at),
  thumbnailUrl: thumbnailOf(video.thumbnail),
  counts: video.count,
  isDeletedOnRemote: video.isDeleted,
});

export const recordFromListItem = ({
  at,
  item: { addedAt, status, video, watchId },
}: Readonly<{ item: typeof SourceItem.Type; at: number }>): typeof VideoRecord.Type => ({
  videoId: watchId,
  savedAt: pipe(
    epochOf(addedAt),
    Option.getOrElse(() => at),
  ),
  updatedAt: at,
  title: video.title ?? "",
  cleanDescription: cleanDescriptionOf(video.shortDescription ?? ""),
  rawDescription: video.shortDescription ?? "",
  tags: [],
  tagNames: [],
  ...ownerOf(video.owner),
  ...seriesOf(Option.none()),
  genreKey: Option.getOrNull(Option.none()),
  durationSec: video.duration ?? UNKNOWN_DURATION,
  registeredAt: dateOf(video.registeredAt, at),
  thumbnailUrl: thumbnailOf(video.thumbnail ?? {}),
  counts: video.count ?? UNCOUNTED,
  isDeletedOnRemote: status === "deleted" || status === "hidden",
});
