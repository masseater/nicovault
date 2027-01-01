import {
  ApprovalMode,
  BundledDecisionTask,
  VideoId,
  ViewBucket,
  ViewDefinition,
} from "@nicovault/schema";
import { Predicate, Schema } from "effect";
import { UiSchema } from "effect/ui";

import { ImportRequest } from "#/importing/index.ts";

/** @hime5 extension.page-message.draft-view */
export const DraftView = Schema.declare((value: unknown): value is typeof ViewDefinition.Type =>
  Predicate.hasProperty(value, "viewId"),
);

/** @hime5 extension.page-message.dialog-name */
export const DialogName = Schema.Literals(["predicate", "import", "options", "settings"]);

/** @hime5 extension.page-message.adding */
export const Adding = Schema.Struct({ videoIds: Schema.Array(VideoId), text: Schema.String });

/** @hime5 extension.page-message.notice */
export const Notice = Schema.Struct({ text: Schema.String, canUndo: Schema.Boolean });

/**
 * @hime5 extension.page-message.page-message
 * @stability experimental
 */
export const PageMessage = UiSchema.TaggedEnum({
  ChoseView: { viewId: Schema.String },
  RequestedView: { view: DraftView, videoIds: Schema.Array(VideoId), opens: Schema.Boolean },
  CreatedView: { view: DraftView },
  RemovedView: { viewId: Schema.String, name: Schema.String },
  Searched: { text: Schema.String },
  ChoseScope: { searchesHere: Schema.Boolean },
  ToggledRules: {},
  Rerolled: {},
  PlayedShown: { isShuffled: Schema.Boolean },
  PlayedFrom: { videoId: VideoId },
  PlayedView: { viewId: Schema.String },
  ToggledVideo: { videoId: VideoId, isRange: Schema.Boolean },
  SelectedAll: {},
  ClearedSelection: {},
  FocusedSearch: {},
  AddedSelection: {},
  RemovedSelection: {},
  OpenedAdding: { videoIds: Schema.Array(VideoId) },
  NamedAdding: { text: Schema.String },
  ClosedAdding: {},
  PlacedVideos: {
    viewId: Schema.String,
    videoIds: Schema.Array(VideoId),
    decision: Schema.Literals(["pin", "exclude", "none"]),
    text: Schema.String,
  },
  PurgedVideos: { videoIds: Schema.Array(VideoId) },
  DraggedOver: { viewId: Schema.String },
  ControlledImport: { request: ImportRequest },
  EditedView: { view: DraftView },
  ReorderedViews: { views: Schema.Array(ViewDefinition) },
  ChoseTab: { tab: ViewBucket },
  ToggledPending: {},
  Measured: { width: Schema.Finite },
  ApprovedJudgment: {
    viewId: Schema.String,
    mode: ApprovalMode,
    tasks: Schema.Array(BundledDecisionTask),
  },
  ClickedAbort: {},
  EndedJudgment: { problem: Schema.String },
  OpenedDialog: { dialog: DialogName },
  ClosedDialog: {},
  SwitchedFollowing: { follows: Schema.Boolean },
  ClickedExport: {},
  ChoseBackup: { files: Schema.Array(Schema.instanceOf(File)) },
  RestoredBackup: { count: Schema.Int },
  DidWork: {},
  FailedWork: { text: Schema.String },
  Changed: { text: Schema.String, stays: Schema.Boolean },
  ClickedUndo: {},
  Undone: {},
  HeldNotice: {},
  ReleasedNotice: {},
  DismissedNotice: {},
});
