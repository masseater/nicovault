import { VaultPageDef } from "#/vault/session/index.ts";

import { FollowMylist } from "./follow-mylist.ts";

/**
 * @hime5 extension.following-updates.following-updates
 * @stability experimental
 */
export const followingUpdates = {
  SwitchedFollowing: VaultPageDef.update("SwitchedFollowing", (step, { follows }) =>
    step.run(FollowMylist.make({ follows })),
  ),
};
