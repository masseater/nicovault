import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { AiSettings } from "#/vault/judge/index.ts";

/**
 * @hime5 extension.settings-message.settings-message
 * @stability experimental
 */
export const SettingsMessage = UiSchema.TaggedEnum({
  Loaded: { form: AiSettings },
  Edited: { form: AiSettings },
  Submitted: {},
  ClickedRemove: {},
  Finished: {},
  Failed: { problem: Schema.String },
  Closed: {},
});
