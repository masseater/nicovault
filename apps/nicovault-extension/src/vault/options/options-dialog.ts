import type { Option } from "effect";

import type { AiStatus } from "#/judge/index.ts";
import { AiOption } from "#/vault/ai-settings/index.ts";
import { BackupOption } from "#/vault/backup/index.ts";
import { Modal } from "#/vault/controls/index.ts";
import { FollowingOption } from "#/vault/following/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

/** @hime5 extension.options-dialog.options */
export type Options = Readonly<{
  isFollowing: boolean;
  status: Option.Option<typeof AiStatus.Type>;
}>;

/** @stability experimental */
export const OptionsDialog = (html: PageHtml, { isFollowing, status }: Options): Content =>
  Modal({
    html,
    title: "設定",
    onClose: PageMessage.ClosedDialog(),
    children: [FollowingOption(html, isFollowing), BackupOption(html), AiOption(html, status)],
  });
