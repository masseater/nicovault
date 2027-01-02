import { Array as Arr } from "effect";

import type { PageMessage } from "#/vault/page/session/index.ts";

import { ChangeVault } from "./change-vault.ts";
import { amountText } from "./placing.ts";

type Edit = ReturnType<typeof ChangeVault.make>;

/** @stability experimental */
export const purge = (videoIds: readonly string[]): Edit =>
  ChangeVault.make({
    change: { _tag: "PurgeVideos", videoIds, text: `${amountText(videoIds)}を削除しました` },
  });

/** @stability experimental */
export const place = ({
  _tag,
  ...placing
}: Extract<typeof PageMessage.Type, { _tag: "PlacedVideos" }>): Edit =>
  ChangeVault.make({ change: { _tag: "PlaceVideos", ...placing } });

const madeText = (name: string, videoIds: readonly string[]): string =>
  Arr.match(videoIds, {
    onEmpty: () => `「${name}」を作りました`,
    onNonEmpty: (added) => `「${name}」を作り、${amountText(added)}を追加しました`,
  });

/** @stability experimental */
export const create = ({
  opens,
  videoIds,
  view,
}: Extract<typeof PageMessage.Type, { _tag: "RequestedView" }>): Edit => {
  const text = madeText(view.name, videoIds);
  return ChangeVault.make({ change: { _tag: "CreateView", view, videoIds, opens, text } });
};
