import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { followMylist } from "#/mylist-following/index.ts";
import { PageMessage } from "#/vault/session/index.ts";

/** @stability experimental */
export class FollowMylist extends Command.Service<FollowMylist>()("nicovault/FollowMylist", {
  args: { follows: Schema.Boolean },
  success: PageMessage,
  mode: "queue",
}) {}

/**
 * @hime5 extension.follow-mylist.follow-mylist-layer
 * @stability experimental
 */
export const followMylistLayer = FollowMylist.toLayer(
  Effect.context<ExtensionArea>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* switched({ follows }: Readonly<{ follows: boolean }>) {
          yield* followMylist(follows);
          return PageMessage.DidWork();
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() =>
          PageMessage.FailedWork({ text: "マイリストの設定を保存できませんでした" }),
        ),
        Effect.provideContext(context),
      ),
    ),
  ),
);
