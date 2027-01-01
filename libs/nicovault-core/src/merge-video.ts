import type { VideoRecord } from "@nicovault/schema";
import { Array as Arr } from "effect";

export const mergeVideo = (
  known: typeof VideoRecord.Type,
  found: typeof VideoRecord.Type,
): typeof VideoRecord.Type => {
  if (found.isDeletedOnRemote) {
    return { ...known, updatedAt: found.updatedAt, isDeletedOnRemote: true };
  }
  if (Arr.isReadonlyArrayEmpty(found.tags)) {
    return {
      ...known,
      updatedAt: found.updatedAt,
      title: found.title,
      counts: found.counts,
      thumbnailUrl: found.thumbnailUrl,
      isDeletedOnRemote: false,
    };
  }
  return { ...found, savedAt: known.savedAt };
};
