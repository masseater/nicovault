import { StoredAiConfig } from "@nicovault/schema/ai-config";
import { readAiConfig, removeAiConfig, writeAiConfig } from "@nicovault/storage/ai-config";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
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
import { Command } from "effect/ui";

import { PermissionGate, allow } from "#/judge/index.ts";
import type { Provider } from "#/judge/index.ts";

import { AiForm, SettingsMessage } from "./settings-message.ts";

/** @hime5 extension.change-ai-config.default-concurrency */
const DEFAULT_CONCURRENCY = 4;

/** @hime5 extension.change-ai-config.provider-names */
const PROVIDER_NAMES: readonly Provider[] = ["cloudflare", "typesafe"];

/** @hime5 extension.change-ai-config.blank-form */
export const BLANK_FORM: typeof AiForm.Type = {
  accountId: Redacted.make(""),
  apiToken: Redacted.make(""),
  apiKey: Redacted.make(""),
  concurrency: DEFAULT_CONCURRENCY,
};

/** @hime5 extension.change-ai-config.config-change */
export const ConfigChange = Schema.TaggedUnion({
  Read: {},
  Save: { form: AiForm },
  Remove: {},
});

/** @stability experimental */
export class ChangeAiConfig extends Command.Service<ChangeAiConfig>()("nicovault/ChangeAiConfig", {
  args: { change: ConfigChange },
  success: SettingsMessage,
  mode: "queue",
}) {}

const formOf = ({
  cloudflare,
  concurrency,
  typesafe,
}: typeof StoredAiConfig.Type): typeof AiForm.Type => ({
  ...BLANK_FORM,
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

const read = Effect.fn(function* read() {
  const stored = yield* readAiConfig;
  const form = pipe(stored, Option.match({ onNone: () => BLANK_FORM, onSome: formOf }));
  return SettingsMessage.Loaded({ form });
});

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

const save = Effect.fn(function* save(form: typeof AiForm.Type) {
  const accountId = textOf(form.accountId);
  const apiToken = textOf(form.apiToken);
  const apiKey = textOf(form.apiKey);
  const config = yield* Schema.decodeEffect(StoredAiConfig)({
    cloudflare: Option.getOrNull(filled([accountId, apiToken], { accountId, apiToken })),
    typesafe: Option.getOrNull(filled([apiKey], { apiKey })),
    concurrency: form.concurrency,
  });
  yield* writeAiConfig(config);
  const providers = pipe(
    PROVIDER_NAMES,
    Arr.filter((provider) => Predicate.isNotNull(config[provider])),
  );
  yield* allow(providers);
  return SettingsMessage.Finished();
});

const remove = Effect.fn(function* remove() {
  const gate = yield* PermissionGate;
  yield* removeAiConfig;
  yield* gate.revoke;
  return SettingsMessage.Finished();
});

const failedWith = (problem: string): typeof SettingsMessage.Type =>
  SettingsMessage.Failed({ problem });

const changed = (
  change: typeof ConfigChange.Type,
): Effect.Effect<typeof SettingsMessage.Type, never, ExtensionArea | PermissionGate> =>
  ConfigChange.match(change, {
    Read: () => read().pipe(Effect.orElseSucceed(() => failedWith("設定を読めませんでした"))),
    Save: ({ form }) =>
      save(form).pipe(
        Effect.catchTags({
          JudgeFailed: () => Effect.succeed(failedWith("保存しましたが、通信は許可されていません")),
          SchemaError: () =>
            Effect.succeed(
              failedWith("アカウント ID は 32 桁の英数字で、API トークンと両方入れてください"),
            ),
          AreaFailed: () => Effect.succeed(failedWith("設定を保存できませんでした")),
        }),
      ),
    Remove: () =>
      remove().pipe(
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() => failedWith("削除できませんでした")),
      ),
  });

/**
 * @hime5 extension.change-ai-config.change-ai-config-layer
 * @stability experimental
 */
export const changeAiConfigLayer = ChangeAiConfig.toLayer(
  Effect.context<ExtensionArea | PermissionGate>().pipe(
    Effect.map(
      (context) =>
        ({ change }): Effect.Effect<typeof SettingsMessage.Type> =>
          changed(change).pipe(Effect.provideContext(context)),
    ),
  ),
);
