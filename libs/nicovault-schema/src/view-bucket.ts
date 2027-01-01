import { Schema } from "effect";

/** @hime5 core.evaluate-view.bucket */
export const ViewBucket = Schema.Literals([
  "matched",
  "grayZone",
  "pending",
  "excluded",
  "rejected",
]);

export const [MATCHED, GRAY_ZONE, PENDING, EXCLUDED, REJECTED] = ViewBucket.literals;
