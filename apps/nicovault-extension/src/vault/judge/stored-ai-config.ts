import { storedValue } from "@nicovault/storage/extension-area";
import { Schema } from "effect";

/** @hime5 storage.ai-config-store.fewest-parallel */
const FEWEST_PARALLEL = 1;

/** @hime5 storage.ai-config-store.most-parallel */
const MOST_PARALLEL = 8;

/** @hime5 storage.ai-config-store.secret */
const Secret = Schema.NonEmptyString.pipe(Schema.RedactedFromValue);

/** @hime5 storage.ai-config-store.account-id */
const AccountId = Schema.String.check(Schema.isPattern(/^[0-9a-f]{32}$/u));

/** @hime5 storage.ai-config-store.stored-ai-config */
export const AiConfig = Schema.Struct({
  cloudflare: Schema.Struct({
    accountId: AccountId,
    apiToken: Secret,
  }).pipe(Schema.NullOr),
  typesafe: Schema.Struct({ apiKey: Secret }).pipe(Schema.NullOr),
  concurrency: Schema.Int.check(
    Schema.isGreaterThanOrEqualTo(FEWEST_PARALLEL),
    Schema.isLessThanOrEqualTo(MOST_PARALLEL),
  ),
});

/** @hime5 storage.ai-config.stored-config */
export const storedConfig = storedValue("aiConfig", AiConfig);
