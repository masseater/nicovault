import type { BundledDecisionTask, VideoRecord } from "@nicovault/schema";
import { Array as Arr, pipe } from "effect";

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
