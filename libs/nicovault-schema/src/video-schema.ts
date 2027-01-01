import { Schema } from "effect";

import { NonNegativeInt, VideoId } from "./scalar-schema.ts";

/** @hime5 core.video-schema.description-code-points */
export const DESCRIPTION_CODE_POINTS = 1000;

/** @hime5 core.video-schema.video-tag */
const VideoTag = Schema.Struct({ name: Schema.NonEmptyString, isLocked: Schema.Boolean });

/** @hime5 core.video-schema.video-counts */
export const VideoCounts = Schema.Struct({
  view: NonNegativeInt,
  comment: NonNegativeInt,
  mylist: NonNegativeInt,
  like: NonNegativeInt,
});

/** @hime5 core.video-schema.video-record */
export const VideoRecord = Schema.Struct({
  videoId: VideoId,
  savedAt: NonNegativeInt,
  updatedAt: NonNegativeInt,
  title: Schema.String,
  cleanDescription: Schema.String.check(Schema.isMaxCodePoints(DESCRIPTION_CODE_POINTS)),
  rawDescription: Schema.String,
  tags: Schema.Array(VideoTag),
  tagNames: Schema.Array(Schema.String),
  ownerId: Schema.NullOr(Schema.String),
  ownerName: Schema.NullOr(Schema.String),
  seriesId: Schema.NullOr(Schema.String),
  seriesTitle: Schema.NullOr(Schema.String),
  genreKey: Schema.NullOr(Schema.String),
  durationSec: NonNegativeInt,
  registeredAt: Schema.String,
  thumbnailUrl: Schema.String,
  counts: VideoCounts,
  isDeletedOnRemote: Schema.Boolean,
});
