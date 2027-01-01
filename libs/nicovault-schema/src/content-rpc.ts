import { Schema } from "effect";

import { VideoId } from "./scalar-schema.ts";
import { VideoRecord } from "./video-schema.ts";

/** @hime5 storage.content-rpc.request */
export const ContentRequest = Schema.TaggedUnion({
  UpsertCapturedVideo: { video: VideoRecord },
  RemoveSavedVideo: { videoId: VideoId },
  OpenVaultTab: {},
  OpenImport: {},
});

/** @hime5 storage.content-rpc.response */
export const ContentResponse = Schema.TaggedUnion({
  Ok: { saved: Schema.Boolean },
  Failed: { reason: Schema.String },
});
