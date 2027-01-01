import { Schema } from "effect";

import { VideoId } from "./scalar-schema.ts";
import { VideoRecord } from "./video-schema.ts";

/** @hime5 storage.content-rpc.request */
export const ContentRequest = Schema.TaggedUnion({
  UpsertCapturedVideo: { video: VideoRecord, isLiked: Schema.Boolean },
  RemoveSavedVideo: { videoId: VideoId },
  OpenVaultTab: {},
  OpenImport: {},
  ListViews: { videoId: VideoId },
  CreateView: { name: Schema.NonEmptyString, videoId: VideoId },
  StartPlaying: { name: Schema.String, videoIds: Schema.Array(VideoId) },
  FindPlace: { videoId: VideoId },
  StopPlaying: {},
  NotePlay: { videoId: VideoId },
  PutInView: { viewId: Schema.String, videoId: VideoId, isInside: Schema.Boolean },
});

/** @hime5 storage.content-rpc.view-choice */
export const ViewChoice = Schema.Struct({
  viewId: Schema.String,
  name: Schema.String,
  isInside: Schema.Boolean,
});

/** @hime5 storage.content-rpc.place */
export const PlayingPlace = Schema.Struct({
  name: Schema.String,
  place: Schema.Int,
  total: Schema.Int,
  previous: Schema.OptionFromNullOr(VideoId),
  next: Schema.OptionFromNullOr(Schema.Struct({ videoId: VideoId, title: Schema.String })),
});

/** @hime5 storage.content-rpc.response */
export const ContentResponse = Schema.TaggedUnion({
  Views: { views: Schema.Array(ViewChoice) },
  Place: { place: Schema.OptionFromNullOr(PlayingPlace) },
  Ok: { saved: Schema.Boolean },
  Failed: { reason: Schema.String },
});
