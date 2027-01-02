import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import { Modal } from "#/vault/controls/index.ts";
import { SettingsDialog } from "#/vault/options/ai-settings/index.ts";

import { AiOption } from "./ai-option.ts";
import { FollowingOption } from "./following-option.ts";
import { KeepingOptions } from "./keeping-options.ts";
import { OptionsDef } from "./options-def.ts";
import { OptionsMessage } from "./options-message.ts";
import { optionsUpdates } from "./options-updates.ts";

/** @stability experimental */
export const Options = OptionsDef.make({
  init: () => ({ showsSettings: false }),
  update: optionsUpdates,
  view: (html, { showsSettings }) => {
    const { folder, following, status } = html.queries;
    if (!html.props.isOpen) {
      return html.div;
    }
    if (showsSettings) {
      const onEmit = { Dismissed: (): typeof OptionsMessage.Type => OptionsMessage.Closed() };
      return html.div.children(SettingsDialog(html, { onEmit }));
    }
    const isFollowing = pipe(AsyncResult.value(following), Option.contains(true));
    const children = [
      FollowingOption(html, isFollowing),
      ...KeepingOptions(html, pipe(AsyncResult.value(folder), Option.flatten)),
      AiOption(html, AsyncResult.value(status)),
    ];
    return html.div.children(
      Modal({ html, title: "設定", onClose: OptionsMessage.Closed(), children }),
    );
  },
});
