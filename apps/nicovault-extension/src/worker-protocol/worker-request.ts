import { VideoId, VideoRecord } from "@nicovault/schema";
import { Schema } from "effect";

import { ImportRequest } from "#/importing/index.ts";

/** @hime5 extension.worker-request.worker-request */
export const WorkerRequest = Schema.TaggedUnion({
  UpsertCapturedVideo: { video: VideoRecord, isLiked: Schema.Boolean },
  RemoveSavedVideo: { videoId: VideoId },
  OpenVaultTab: {},
  OpenImport: {},
  ListViews: { videoId: VideoId },
  CreateView: { name: Schema.NonEmptyString, videoId: VideoId },
  PutInView: { viewId: Schema.String, videoId: VideoId, isInside: Schema.Boolean },
  StartPlaying: { name: Schema.String, videoIds: Schema.Array(VideoId) },
  FindPlace: { videoId: VideoId },
  StopPlaying: {},
  NotePlay: { videoId: VideoId },
  SyncFolder: {},
  ControlImport: { request: ImportRequest },
});
