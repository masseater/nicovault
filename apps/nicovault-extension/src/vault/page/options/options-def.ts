import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { FolderAct, WatchFolder } from "#/vault/page/session/index.ts";

import { OptionsMessage } from "./options-message.ts";
import { WatchAiStatus } from "./watch-ai-status.ts";
import { WatchFollowing } from "./watch-following.ts";

/**
 * @hime5 extension.options-dialog.options-events
 * @stability experimental
 */
export const OptionsEvents = UiSchema.TaggedEnum({
  Dismissed: {},
  TendedFolder: { act: FolderAct },
  Restored: { count: Schema.Int },
  Failed: { text: Schema.String },
});

/**
 * @hime5 extension.options-def.options-def
 * @stability experimental
 */
export const OptionsDef = Html.component({
  name: "Options",
  props: Schema.Struct({ isOpen: Schema.Boolean }),
  model: Schema.Struct({ showsSettings: Schema.Boolean }),
  message: OptionsMessage,
  events: OptionsEvents,
  queries: {
    folder: { query: WatchFolder, args: () => ({}) },
    following: { query: WatchFollowing, args: () => ({}) },
    status: { query: WatchAiStatus, args: () => ({}) },
  },
});
