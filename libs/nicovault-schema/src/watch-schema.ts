import { Schema } from "effect";

import { NonNegativeInt, VideoId } from "./scalar-schema.ts";
import { VideoCounts } from "./video-schema.ts";

/** @hime5 core.normalize.missing-text */
const MissingText = Schema.String.pipe(Schema.NullOr, Schema.optional);

/** @hime5 core.normalize.named */
export const Named = Schema.Struct({
  id: Schema.Union([Schema.Int, Schema.String]).pipe(Schema.NullOr),
  nickname: MissingText,
  name: MissingText,
});

/** @hime5 core.normalize.thumbnail */
export const Thumbnail = Schema.Struct({
  url: Schema.String,
  middleUrl: MissingText,
  largeUrl: MissingText,
});

/** @hime5 core.normalize.list-thumbnail */
const ListThumbnail = Schema.Struct({
  url: MissingText,
  middleUrl: MissingText,
  largeUrl: MissingText,
});

/** @hime5 core.normalize.series */
export const Series = Schema.Struct({
  id: Schema.Union([Schema.Int, Schema.String]),
  title: Schema.String,
});

/** @hime5 core.normalize.genre */
const Genre = Schema.Struct({ key: Schema.String });

/** @hime5 core.normalize.payload-tag */
const PayloadTag = Schema.Struct({ name: Schema.NonEmptyString, isLocked: Schema.Boolean });

/** @hime5 core.normalize.watch-payload */
export const WatchPayload = Schema.Struct({
  video: Schema.Struct({
    id: VideoId,
    title: Schema.String,
    description: Schema.String,
    count: VideoCounts,
    duration: NonNegativeInt,
    thumbnail: Thumbnail,
    registeredAt: Schema.String,
    isDeleted: Schema.Boolean,
  }),
  tag: Schema.Struct({ items: Schema.Array(PayloadTag) }),
  owner: Schema.NullOr(Named),
  channel: Named.pipe(Schema.NullOr, Schema.optional),
  genre: Genre.pipe(Schema.NullOr, Schema.optional),
});

/** @hime5 core.normalize.list-item */
export const ListItem = Schema.Struct({
  watchId: VideoId,
  addedAt: MissingText,
  status: MissingText,
  video: Schema.Struct({
    title: MissingText,
    registeredAt: MissingText,
    count: VideoCounts.pipe(Schema.NullOr, Schema.optional),
    thumbnail: ListThumbnail.pipe(Schema.NullOr, Schema.optional),
    duration: NonNegativeInt.pipe(Schema.NullOr, Schema.optional),
    shortDescription: MissingText,
    owner: Named.pipe(Schema.NullOr, Schema.optional),
  }),
});
