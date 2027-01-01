import type {
  BundledDecisionTask,
  ListItem,
  Named,
  Series,
  Thumbnail,
  VideoRecord,
  WatchPayload,
} from "@nicovault/schema";
import { Array as Arr, Option, flow, pipe } from "effect";

import { cleanDescriptionOf, foldText } from "./clean-text.ts";

/** @hime5 core.normalize.first-epoch */
const FIRST_EPOCH = 0;

const thumbnailOf = ({ largeUrl, middleUrl, url }: typeof Thumbnail.Type): string =>
  largeUrl ?? middleUrl ?? url;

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
  registeredAt: video.registeredAt,
  thumbnailUrl: thumbnailOf(video.thumbnail),
  counts: video.count,
  isDeletedOnRemote: video.isDeleted,
});

export const recordFromListItem = ({
  at,
  item: { addedAt, status, video, watchId },
}: Readonly<{ item: typeof ListItem.Type; at: number }>): typeof VideoRecord.Type => ({
  videoId: watchId,
  savedAt: pipe(
    epochOf(addedAt),
    Option.getOrElse(() => at),
  ),
  updatedAt: at,
  title: video.title,
  cleanDescription: cleanDescriptionOf(video.shortDescription ?? ""),
  rawDescription: video.shortDescription ?? "",
  tags: [],
  tagNames: [],
  ...ownerOf(video.owner),
  ...seriesOf(Option.none()),
  genreKey: Option.getOrNull(Option.none()),
  durationSec: video.duration,
  registeredAt: video.registeredAt,
  thumbnailUrl: thumbnailOf(video.thumbnail),
  counts: video.count,
  isDeletedOnRemote: status === "deleted" || status === "hidden",
});

export const toDecisionState = ({
  cleanDescription,
  ownerName,
  seriesTitle,
  tags,
  title,
}: typeof VideoRecord.Type): (typeof BundledDecisionTask.Type)["state"] => ({
  title,
  tags: pipe(
    tags,
    Arr.map(({ name }) => name),
  ),
  owner: ownerName,
  series: seriesTitle,
  description: cleanDescription,
});
