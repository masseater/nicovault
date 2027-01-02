import type { VideoRecord } from "@nicovault/schema";
import { Array as Arr, Predicate } from "effect";

export const lacksDetails = ({
  genreKey,
  isDeletedOnRemote,
  tags,
}: typeof VideoRecord.Type): boolean =>
  !isDeletedOnRemote && Arr.isReadonlyArrayEmpty(tags) && Predicate.isNull(genreKey);
