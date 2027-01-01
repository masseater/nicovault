import { Schema } from "effect";

import { VideoId } from "./scalar-schema.ts";
import { VideoRecord } from "./video-schema.ts";

/** @hime5 storage.content-rpc.request */
export const ContentRequest = Schema.TaggedUnion({
  UpsertCapturedVideo: { video: VideoRecord },
  RemoveSavedVideo: { videoId: VideoId },
  OpenVaultTab: {},
  OpenImport: {},
  ListViews: { videoId: VideoId },
  PutInView: { viewId: Schema.String, videoId: VideoId, isInside: Schema.Boolean },
});

/** @hime5 storage.content-rpc.view-choice */
export const ViewChoice = Schema.Struct({
  viewId: Schema.String,
  name: Schema.String,
  isInside: Schema.Boolean,
});

/** @hime5 storage.content-rpc.response */
export const ContentResponse = Schema.TaggedUnion({
  Views: { views: Schema.Array(ViewChoice) },
  Ok: { saved: Schema.Boolean },
  Failed: { reason: Schema.String },
});
