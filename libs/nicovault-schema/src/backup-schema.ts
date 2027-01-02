import { Schema } from "effect";

import { ViewDefinition } from "./filter-schema.ts";
import { OverrideRecord, PredicateSpec, VerdictRecord } from "./judgment-schema.ts";
import { NonNegativeInt } from "./scalar-schema.ts";
import { VideoRecord } from "./video-schema.ts";

/** @hime5 core.backup-schema.format-version */
const FORMAT_VERSION = 1;

/** @hime5 core.backup-schema.vault-backup */
export const VaultBackup = Schema.Struct({
  formatVersion: Schema.Literal(FORMAT_VERSION),
  exportedAt: NonNegativeInt,
  videos: Schema.Array(VideoRecord),
  predicates: Schema.Array(PredicateSpec),
  views: Schema.Array(ViewDefinition),
  verdicts: Schema.Array(VerdictRecord),
  overrides: Schema.Array(OverrideRecord),
  plays: Schema.optional(Schema.Record(Schema.String, Schema.Int)),
  followsMylist: Schema.optional(Schema.Boolean),
});
