import type { VideoRecord } from "@nicovault/schema";
import { Array as Arr, Option, Predicate, String as Str, pipe } from "effect";

type Video = typeof VideoRecord.Type;

const written = (found: string, known: string): string =>
  pipe(
    Option.some(found),
    Option.filter(Str.isNonEmpty),
    Option.getOrElse(() => known),
  );

const tagsOf = (known: Video, found: Video): Pick<Video, "tags" | "tagNames"> =>
  Arr.match(found.tags, {
    onEmpty: () => ({ tags: known.tags, tagNames: known.tagNames }),
    onNonEmpty: () => ({ tags: found.tags, tagNames: found.tagNames }),
  });

const isFromList = ({ tags }: Video): boolean => Arr.isReadonlyArrayEmpty(tags);

const descriptionOf = (
  known: Video,
  found: Video,
): Pick<Video, "cleanDescription" | "rawDescription"> => {
  if (isFromList(found) && Str.isNonEmpty(known.rawDescription)) {
    return { cleanDescription: known.cleanDescription, rawDescription: known.rawDescription };
  }
  return {
    cleanDescription: written(found.cleanDescription, known.cleanDescription),
    rawDescription: written(found.rawDescription, known.rawDescription),
  };
};

export const mergeVideo = (known: Video, found: Video): Video => {
  if (found.isDeletedOnRemote) {
    return { ...known, updatedAt: found.updatedAt, isDeletedOnRemote: true };
  }
  return {
    ...found,
    ...tagsOf(known, found),
    ...descriptionOf(known, found),
    savedAt: known.savedAt,
    title: written(found.title, known.title),
    thumbnailUrl: written(found.thumbnailUrl, known.thumbnailUrl),
    durationSec: found.durationSec || known.durationSec,
    ownerId: found.ownerId ?? known.ownerId,
    ownerName: found.ownerName ?? known.ownerName,
    seriesId: found.seriesId ?? known.seriesId,
    seriesTitle: found.seriesTitle ?? known.seriesTitle,
    genreKey: found.genreKey ?? known.genreKey,
  };
};

export const lacksDetails = ({ genreKey, isDeletedOnRemote, tags }: Video): boolean =>
  !isDeletedOnRemote && Arr.isReadonlyArrayEmpty(tags) && Predicate.isNull(genreKey);
