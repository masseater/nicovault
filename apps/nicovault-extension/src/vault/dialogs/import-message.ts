import { Schema } from "effect";
import { UiSchema } from "effect/ui";

/**
 * @hime5 extension.import-message.import-message
 * @stability experimental
 */
export const ImportMessage = UiSchema.TaggedEnum({
  ToggledList: { key: Schema.String },
  ToggledDetails: {},
  Started: {},
  Took: { count: Schema.Int },
  FoundDetails: { total: Schema.Int },
  Detailed: {},
  Finished: {},
  Failed: {},
  Stopped: {},
  Closed: {},
});
