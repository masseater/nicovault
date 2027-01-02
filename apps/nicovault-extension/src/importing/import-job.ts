import { Schema } from "effect";

import { SourceList } from "#/niconico/index.ts";

/** @hime5 extension.import-job.import-job */
export const ImportJob = Schema.Struct({
  status: Schema.Literals(["running", "waiting", "paused", "finished"]),
  sources: Schema.Array(SourceList),
  sourceTotal: Schema.Int,
  wantsDetails: Schema.Boolean,
  taken: Schema.Int,
  reading: Schema.Int,
  detailTotal: Schema.Int,
  detailsLeft: Schema.Int,
  secondsLeft: Schema.Int,
  unread: Schema.Int,
  troubles: Schema.Array(Schema.String),
});

/** @hime5 extension.import-job.import-request */
export const ImportRequest = Schema.TaggedUnion({
  StartImport: { sources: Schema.Array(SourceList), wantsDetails: Schema.Boolean },
  PauseImport: {},
  ResumeImport: {},
  DismissImport: {},
});
