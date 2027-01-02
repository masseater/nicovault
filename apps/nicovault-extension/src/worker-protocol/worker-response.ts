import { VideoId } from "@nicovault/schema";
import { Schema } from "effect";

/** @hime5 extension.worker-response.view-choice */
export const ViewChoice = Schema.Struct({
  viewId: Schema.String,
  name: Schema.String,
  isInside: Schema.Boolean,
});

/** @hime5 extension.worker-response.playing-place */
export const PlayingPlace = Schema.Struct({
  name: Schema.String,
  place: Schema.Int,
  total: Schema.Int,
  previous: Schema.OptionFromNullOr(VideoId),
  next: Schema.OptionFromNullOr(Schema.Struct({ videoId: VideoId, title: Schema.String })),
});

/** @hime5 extension.worker-response.worker-response */
export const WorkerResponse = Schema.TaggedUnion({
  Done: {},
  Views: { views: Schema.Array(ViewChoice) },
  Place: { place: Schema.OptionFromNullOr(PlayingPlace) },
  Failed: { reason: Schema.String },
});
