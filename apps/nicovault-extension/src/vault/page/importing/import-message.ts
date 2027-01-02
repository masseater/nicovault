import { Schema } from "effect";
import { UiSchema } from "effect/ui";

/**
 * @hime5 extension.import-message.import-message
 * @stability experimental
 */
export const ImportMessage = UiSchema.TaggedEnum({
  ToggledList: { key: Schema.String },
  ToggledDetails: {},
  ToggledAll: {},
  Started: {},
  Accepted: {},
  Refused: { text: Schema.String },
  Closed: {},
});
