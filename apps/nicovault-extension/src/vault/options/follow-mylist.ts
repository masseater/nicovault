import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { MylistFollowing } from "#/mylist-following/index.ts";

import { OptionsMessage } from "./options-message.ts";

/** @stability experimental */
export class FollowMylist extends Command.Service<FollowMylist>()("nicovault/FollowMylist", {
  args: { follows: Schema.Boolean },
  success: OptionsMessage,
  mode: "queue",
}) {}

/**
 * @hime5 extension.follow-mylist.follow-mylist-layer
 * @stability experimental
 */
export const followMylistLayer = FollowMylist.toLayer(
  MylistFollowing.pipe(
    Effect.map(({ turn }) =>
      Effect.fn(
        function* switched({ follows }: Readonly<{ follows: boolean }>) {
          yield* turn(follows);
          return OptionsMessage.DidWork();
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() =>
          OptionsMessage.Failed({ text: "マイリストの設定を保存できませんでした" }),
        ),
      ),
    ),
  ),
);
