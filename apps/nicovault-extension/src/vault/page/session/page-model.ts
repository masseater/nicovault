import { VideoId, ViewBucket } from "@nicovault/schema";
import { Schema } from "effect";

import { Adding, DialogName, DraftView, Notice } from "./page-message.ts";

/** @hime5 extension.page-model.home */
export const HOME = "home";

/** @hime5 extension.page-model.judgment-check */
const JudgmentCheck = Schema.Struct({ videoId: Schema.String, predicateHash: Schema.String });

/** @hime5 extension.page-model.page-model */
export const PageModel = Schema.Struct({
  viewId: Schema.String,
  drafts: Schema.Record(Schema.String, DraftView),
  tab: ViewBucket,
  showsPending: Schema.Boolean,
  showsRules: Schema.Boolean,
  searchesHere: Schema.Boolean,
  rerolled: Schema.Int,
  dialog: Schema.OptionFromNullOr(DialogName),
  search: Schema.String,
  selected: Schema.Array(VideoId),
  anchor: Schema.String,
  grabbed: Schema.String,
  dropping: Schema.String,
  adding: Schema.OptionFromNullOr(Adding),
  checks: JudgmentCheck.pipe(Schema.Array, Schema.OptionFromNullOr),
  problem: Schema.String,
  notice: Schema.OptionFromNullOr(Notice),
  width: Schema.Finite,
});
