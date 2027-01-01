import { Schema } from "effect";
import { UiSchema } from "effect/ui";

/** @hime5 extension.settings-message.secret */
const Secret = Schema.Redacted(Schema.String);

/** @hime5 extension.settings-message.ai-form */
export const AiForm = Schema.Struct({
  accountId: Secret,
  apiToken: Secret,
  apiKey: Secret,
  concurrency: Schema.Int,
});

/**
 * @hime5 extension.settings-message.settings-message
 * @stability experimental
 */
export const SettingsMessage = UiSchema.TaggedEnum({
  Loaded: { form: AiForm },
  Edited: { form: AiForm },
  Submitted: {},
  ClickedRemove: {},
  Finished: {},
  Failed: { problem: Schema.String },
  Closed: {},
});
