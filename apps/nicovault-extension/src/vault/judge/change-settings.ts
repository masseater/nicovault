import {
  Array as Arr,
  Effect,
  Option,
  Predicate,
  Redacted,
  Schema,
  String as Str,
  pipe,
} from "effect";

import { BLANK_SETTINGS } from "./ai-settings.ts";
import type { AiSettings } from "./ai-settings.ts";
import { PermissionGate, allow } from "./permission-gate.ts";
import type { Provider } from "./provider.ts";
import { SettingsFailed } from "./settings-failed.ts";
import { AiConfig, storedConfig } from "./stored-ai-config.ts";

/** @hime5 extension.change-ai-config.provider-names */
const PROVIDER_NAMES: readonly Provider[] = ["cloudflare", "typesafe"];

const settingsOf = ({
  cloudflare,
  concurrency,
  typesafe,
}: typeof AiConfig.Type): typeof AiSettings.Type => ({
  ...BLANK_SETTINGS,
  ...pipe(
    Option.fromNullOr(cloudflare),
    Option.match({
      onNone: () => ({}),
      onSome: ({ accountId, apiToken }) => ({ accountId: Redacted.make(accountId), apiToken }),
    }),
  ),
  ...typesafe,
  concurrency,
});

const unstored = (): SettingsFailed => SettingsFailed.make({ reason: "unstored" });

/** @hime5 extension.change-settings.read-settings */
export const readSettings = storedConfig.read.pipe(
  Effect.mapBoth({
    onSuccess: Option.match({ onNone: () => BLANK_SETTINGS, onSome: settingsOf }),
    onFailure: unstored,
  }),
);

const textOf = (secret: Redacted.Redacted): string => pipe(Redacted.value(secret), Str.trim);

const filled = <Value>(parts: readonly string[], value: Value): Option.Option<Value> =>
  pipe(
    Option.some(value),
    Option.filter(() =>
      pipe(
        parts,
        Arr.some((part) => Str.isNonEmpty(part)),
      ),
    ),
  );

export const saveSettings = Effect.fn(
  function* saveSettings(settings: typeof AiSettings.Type) {
    const accountId = textOf(settings.accountId);
    const apiToken = textOf(settings.apiToken);
    const apiKey = textOf(settings.apiKey);
    const config = yield* Schema.decodeEffect(AiConfig)({
      cloudflare: Option.getOrNull(filled([accountId, apiToken], { accountId, apiToken })),
      typesafe: Option.getOrNull(filled([apiKey], { apiKey })),
      concurrency: settings.concurrency,
    });
    yield* storedConfig.write(config);
    const providers = pipe(
      PROVIDER_NAMES,
      Arr.filter((provider) => Predicate.isNotNull(config[provider])),
    );
    yield* allow(providers);
  },
  Effect.catchTags({
    JudgeFailed: () => SettingsFailed.make({ reason: "denied" }),
    SchemaError: () => SettingsFailed.make({ reason: "invalid" }),
    AreaFailed: () => unstored(),
  }),
);

/** @hime5 extension.change-settings.forget-settings */
export const forgetSettings = Effect.gen(function* forgetSettings() {
  const gate = yield* PermissionGate;
  yield* storedConfig.remove;
  yield* gate.revoke;
}).pipe(Effect.mapError(unstored));
