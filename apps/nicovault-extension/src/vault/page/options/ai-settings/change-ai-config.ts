import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { AiSettings, Judge } from "#/vault/judge/index.ts";

import { SettingsMessage } from "./settings-message.ts";

/** @hime5 extension.change-ai-config.config-change */
export const ConfigChange = Schema.TaggedUnion({
  Read: {},
  Save: { form: AiSettings },
  Remove: {},
});

/** @stability experimental */
export class ChangeAiConfig extends Command.Service<ChangeAiConfig>()("nicovault/ChangeAiConfig", {
  args: { change: ConfigChange },
  success: SettingsMessage,
  mode: "queue",
}) {}

/** @hime5 extension.change-ai-config.save-problems */
const SAVE_PROBLEMS = {
  invalid: "アカウント ID は 32 桁の英数字で、API トークンと両方入れてください",
  unstored: "設定を保存できませんでした",
  denied: "保存しましたが、通信は許可されていません",
} as const;

const failedWith = (problem: string): typeof SettingsMessage.Type =>
  SettingsMessage.Failed({ problem });

/**
 * @hime5 extension.change-ai-config.change-ai-config-layer
 * @stability experimental
 */
export const changeAiConfigLayer = ChangeAiConfig.toLayer(
  Judge.pipe(
    Effect.map(
      ({ settings }) =>
        ({ change }): Effect.Effect<typeof SettingsMessage.Type> =>
          ConfigChange.match(change, {
            Read: () =>
              settings.read.pipe(
                Effect.map((form) => SettingsMessage.Loaded({ form })),
                Effect.orElseSucceed(() => failedWith("設定を読めませんでした")),
              ),
            Save: ({ form }) =>
              settings.save(form).pipe(
                Effect.as(SettingsMessage.Finished()),
                Effect.catchTag("SettingsFailed", ({ reason }) =>
                  Effect.succeed(failedWith(SAVE_PROBLEMS[reason])),
                ),
              ),
            Remove: () =>
              settings.forget.pipe(
                Effect.as(SettingsMessage.Finished()),
                Effect.tapError(Effect.logWarning),
                Effect.orElseSucceed(() => failedWith("削除できませんでした")),
              ),
          }),
    ),
  ),
);
