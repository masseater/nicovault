import {
  ApprovalMode,
  BundledDecisionTask,
  VideoId,
  ViewBucket,
  ViewDefinition,
} from "@nicovault/schema";
import { Predicate, Schema } from "effect";
import { UiSchema } from "effect/ui";

/** @hime5 extension.page-message.draft-view */
export const DraftView = Schema.declare((value: unknown): value is typeof ViewDefinition.Type =>
  Predicate.hasProperty(value, "viewId"),
);

/** @hime5 extension.page-message.dialog-name */
export const DialogName = Schema.Literals(["predicate", "import", "settings"]);

/** @hime5 extension.page-message.adding */
export const Adding = Schema.Struct({ videoId: Schema.String, title: Schema.String });

/** @hime5 extension.page-message.question */
export const Question = Schema.TaggedUnion({
  RemoveView: { viewId: Schema.String, name: Schema.String },
  PurgeVideo: { videoId: Schema.String, title: Schema.String },
});

/**
 * @hime5 extension.page-message.page-message
 * @stability experimental
 */
export const PageMessage = UiSchema.TaggedEnum({
  ChoseView: { viewId: Schema.String },
  RequestedView: { view: DraftView, videoIds: Schema.Array(VideoId) },
  ChoseVideo: { video: Adding },
  ClosedAdding: {},
  EditedView: { view: DraftView },
  ReorderedViews: { views: Schema.Array(ViewDefinition) },
  ChoseTab: { tab: ViewBucket },
  ToggledPending: {},
  ToggledOverride: {
    viewId: Schema.String,
    videoId: Schema.String,
    decision: Schema.Literals(["pin", "exclude", "none"]),
  },
  Asked: { question: Question },
  Confirmed: { question: Question },
  Cancelled: {},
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
  CreatedView: { viewId: Schema.String },
  SwitchedFollowing: { follows: Schema.Boolean },
  ClickedExport: {},
  ChoseBackup: { files: Schema.Array(Schema.instanceOf(File)) },
  RestoredBackup: { count: Schema.Int },
  DidWork: {},
  FailedWork: { text: Schema.String },
  DismissedNotice: {},
});
