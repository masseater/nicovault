import { Schema } from "effect";
import type { View } from "effect/ui";
import { UiSchema } from "effect/ui";
import type { Html } from "effect/ui/html";

import { FolderAct } from "#/vault/page/session/index.ts";

/**
 * @hime5 extension.options-message.options-message
 * @stability experimental
 */
export const OptionsMessage = UiSchema.TaggedEnum({
  SwitchedFollowing: { follows: Schema.Boolean },
  TendedFolder: { act: FolderAct },
  ClickedExport: {},
  ChoseBackup: { files: Schema.Array(Schema.instanceOf(File)) },
  Restored: { count: Schema.Int },
  OpenedSettings: {},
  Closed: {},
  DidWork: {},
  Failed: { text: Schema.String },
});

/** @stability experimental */
export type OptionsHtml = Html.H<typeof OptionsMessage.Type>;

/** @stability experimental */
export type OptionsContent = View.Content<typeof OptionsMessage.Type>;
