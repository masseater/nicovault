import { Redacted, Schema } from "effect";

/** @hime5 extension.ai-settings.default-concurrency */
const DEFAULT_CONCURRENCY = 4;

/** @hime5 extension.settings-message.secret */
const Secret = Schema.Redacted(Schema.String);

/** @hime5 extension.settings-message.ai-form */
export const AiSettings = Schema.Struct({
  accountId: Secret,
  apiToken: Secret,
  apiKey: Secret,
  concurrency: Schema.Int,
});

/** @hime5 extension.change-ai-config.blank-form */
export const BLANK_SETTINGS: typeof AiSettings.Type = {
  accountId: Redacted.make(""),
  apiToken: Redacted.make(""),
  apiKey: Redacted.make(""),
  concurrency: DEFAULT_CONCURRENCY,
};
