import { EXCLUDED, PlacingDecision } from "@nicovault/schema";

import type { Showing, View } from "#/vault/page/catalog/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";

/** @hime5 nicovault-extension.vault.state.placing.videos */
type Videos = readonly string[];

type Placed = ReturnType<typeof PageMessage.PlacedVideos>;

export const amountText = ({ length }: Videos): string => `${length.toLocaleString()} 本`;

/** @stability experimental */
export const putIn = ({ name, viewId }: View, videoIds: Videos): Placed => {
  const text = `「${name}」に ${amountText(videoIds)}を追加しました`;
  return PageMessage.PlacedVideos({ viewId, videoIds, decision: PlacingDecision.enums.pin, text });
};

/** @stability experimental */
export const letGo = ({ name, viewId }: View, videoIds: Videos): Placed => {
  const text = `「${name}」から ${amountText(videoIds)}を外しました`;
  return PageMessage.PlacedVideos({ viewId, videoIds, decision: PlacingDecision.enums.none, text });
};

/** @stability experimental */
export const takenOut = ({ isManual, model, view }: Showing, videoIds: Videos): Placed => {
  const { name, viewId } = view;
  if (model.tab === EXCLUDED) {
    const text = `「${name}」に ${amountText(videoIds)}を戻しました`;
    return PageMessage.PlacedVideos({
      viewId,
      videoIds,
      decision: PlacingDecision.enums.none,
      text,
    });
  }
  if (isManual) {
    return letGo(view, videoIds);
  }
  const text = `「${name}」から ${amountText(videoIds)}を外しました`;
  return PageMessage.PlacedVideos({
    viewId,
    videoIds,
    decision: PlacingDecision.enums.exclude,
    text,
  });
};
