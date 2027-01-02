import { EXCLUDED } from "@nicovault/schema";

import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { IconButton } from "#/vault/page/controls/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { takenOut } from "./placing.ts";

/** @stability experimental */
export const TakeOutButton = (
  html: PageHtml,
  showed: Showing,
  videoId: string,
): readonly Content[] => {
  const { model, view } = showed;
  if (view.viewId === ALL_VIDEOS.viewId) {
    return [];
  }
  const onPress = takenOut(showed, [videoId]);
  if (model.tab === EXCLUDED) {
    return [IconButton({ html, icon: "undo", label: "このリストに戻す", onPress })];
  }
  return [IconButton({ html, icon: "remove", label: "このリストから外す", onPress })];
};
