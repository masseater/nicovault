import { Redacted, Schema, String as Str } from "effect";
import type { View } from "effect/ui";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { AiSettings, BLANK_SETTINGS } from "#/vault/judge/index.ts";
import { Modal, TextButton, Threshold } from "#/vault/page/controls/index.ts";

import { ChangeAiConfig } from "./change-ai-config.ts";
import { SettingsMessage } from "./settings-message.ts";

/**
 * @hime5 extension.settings-dialog.settings-events
 * @stability experimental
 */
export const SettingsEvents = UiSchema.TaggedEnum({ Dismissed: {} });

/** @hime5 extension.settings-dialog.parallel-range */
const PARALLEL_RANGE = { min: 1, max: 8, step: 1 } as const;

/** @hime5 nicovault-extension.vault.dialogs.settings-dialog.settings-dialog-def */
const SettingsDialogDef = Html.component({
  name: "SettingsDialog",
  model: Schema.Struct({ form: AiSettings, problem: Schema.String }),
  message: SettingsMessage,
  events: SettingsEvents,
});

const SecretField = SettingsDialogDef.fragment(
  (
    html,
    form: typeof AiSettings.Type,
    { label, name }: Readonly<{ label: string; name: "accountId" | "apiToken" | "apiKey" }>,
  ) =>
    html.label.class("form-field").children(
      label,
      html.input
        .class("field")
        .attrs({ type: "password", autocomplete: "off", spellcheck: "false" })
        .value(Redacted.value(form[name]))
        .on("input", ({ value }) =>
          SettingsMessage.Edited({ form: { ...form, [name]: Redacted.make(value) } }),
        ),
    ),
);

const Fields = SettingsDialogDef.fragment(
  (html, form: typeof AiSettings.Type): readonly View.Content<typeof SettingsMessage.Type>[] => [
    html.fieldset
      .class("form-group")
      .children(
        html.legend("Cloudflare Workers AI（Clef）"),
        SecretField(html, form, { label: "アカウント ID", name: "accountId" }),
        SecretField(html, form, { label: "API トークン", name: "apiToken" }),
      ),
    html.fieldset
      .class("form-group")
      .children(
        html.legend("TypeSafe System One（Jev）"),
        SecretField(html, form, { label: "API キー", name: "apiKey" }),
      ),
    Threshold({
      html,
      label: "同時に送る数",
      range: PARALLEL_RANGE,
      values: [form.concurrency],
      shown: String(form.concurrency),
      onMove: ([concurrency = form.concurrency]) =>
        SettingsMessage.Edited({ form: { ...form, concurrency } }),
    }),
  ],
);

/** @stability experimental */
export const SettingsDialog = SettingsDialogDef.make({
  init: (step) =>
    step
      .set({ form: BLANK_SETTINGS, problem: "" })
      .run(ChangeAiConfig.make({ change: { _tag: "Read" } })),
  update: {
    Loaded: (step, { form }) => step.evolve({ form }),
    Edited: (step, { form }) => step.evolve({ form, problem: "" }),
    Submitted: (step) =>
      step.run(ChangeAiConfig.make({ change: { _tag: "Save", form: step.model.form } })),
    ClickedRemove: (step) => step.run(ChangeAiConfig.make({ change: { _tag: "Remove" } })),
    Finished: (step) => step.emit(SettingsEvents.Dismissed()),
    Failed: (step, { problem }) => step.evolve({ problem }),
    Closed: (step) => step.emit(SettingsEvents.Dismissed()),
  },
  view: (html, { form, problem }) => {
    const remove = TextButton({
      html,
      label: "API キーと通信権限を削除",
      tone: "danger",
      onPress: SettingsMessage.ClickedRemove(),
    });
    const save = html.button
      .class("button button-strong")
      .attr("type", "submit")
      .children("保存して通信を許可");
    const body = html.form
      .class("form")
      .attr("novalidate", "")
      .on("submit", SettingsMessage.Submitted())
      .children(
        ...Fields(html, form),
        Str.isNonEmpty(problem) && html.p.class("problem").attr("role", "alert").children(problem),
        html.div.class("modal-actions").children(remove, save),
      );
    return Modal({
      html,
      title: "AI 設定",
      onClose: SettingsMessage.Closed(),
      children: [body],
    });
  },
});
