import { PredicateSpec } from "@nicovault/schema";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { PredicateDraft } from "./predicate-draft.ts";

/**
 * @hime5 extension.predicate-message.predicate-message
 * @stability experimental
 */
export const PredicateMessage = UiSchema.TaggedEnum({
  Edited: { draft: PredicateDraft },
  Submitted: {},
  Saved: { spec: PredicateSpec },
  Failed: {},
  Picked: { spec: PredicateSpec },
  ClickedRemove: { predicateHash: Schema.String },
  Removed: {},
  Closed: {},
});
