import { Schema } from "effect";

/** @hime5 extension.ai-status.ai-status */
export const AiStatus = Schema.Struct({
  cloudflare: Schema.Boolean,
  typesafe: Schema.Boolean,
  concurrency: Schema.Int,
});
