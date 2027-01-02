import { Array as Arr } from "effect";

import type { Showing } from "#/vault/catalog/index.ts";
import { LabeledButton } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

/** @stability experimental */
export const PlayButtons = (html: PageHtml, showed: Showing): readonly Content[] => {
  const disabled = Arr.isReadonlyArrayEmpty(showed.result.matched);
  return [
    LabeledButton({
      html,
      icon: "play",
      label: "続けて再生",
      tone: "strong",
      disabled,
      onPress: PageMessage.PlayedShown({ isShuffled: false }),
    }),
    LabeledButton({
      html,
      icon: "shuffle",
      label: "シャッフル",
      disabled,
      onPress: PageMessage.PlayedShown({ isShuffled: true }),
    }),
  ];
};
