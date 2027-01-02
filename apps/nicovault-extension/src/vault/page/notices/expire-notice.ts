import { Effect } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/page/session/index.ts";

/** @hime5 extension.expire-notice.shown-for */
const SHOWN_FOR = "8 seconds";

/** @stability experimental */
export class ExpireNotice extends Command.Service<ExpireNotice>()("nicovault/ExpireNotice", {
  args: {},
  success: PageMessage,
  mode: "switch",
}) {}

/**
 * @hime5 extension.expire-notice.expire-notice-layer
 * @stability experimental
 */
export const expireNoticeLayer = ExpireNotice.toLayer(
  Effect.succeed((): Effect.Effect<typeof PageMessage.Type> =>
    Effect.sleep(SHOWN_FOR).pipe(Effect.as(PageMessage.DismissedNotice())),
  ),
);
