import { Schema } from "effect";

import { ViewDefinition } from "./filter-schema.ts";
import { OverrideRecord, PredicateSpec, VerdictRecord } from "./judgment-schema.ts";
import { VideoRecord } from "./video-schema.ts";

/** @hime5 storage.vault-store.snapshot */
export const VaultSnapshot = Schema.Struct({
  videos: Schema.Array(VideoRecord),
  predicates: Schema.Array(PredicateSpec),
  views: Schema.Array(ViewDefinition),
  verdicts: Schema.Array(VerdictRecord),
  overrides: Schema.Array(OverrideRecord),
});
