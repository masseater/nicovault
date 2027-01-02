import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class VideoGone extends taggedError<VideoGone, { readonly brand: unique symbol }>()(
  "VideoGone",
  { videoId: Schema.String },
) {}
