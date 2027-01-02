import { EXCLUDED, VideoId } from "@nicovault/schema";
import { Array as Arr, Schema, String as Str, pipe } from "effect";

import type { Showing, View } from "#/vault/catalog/index.ts";
import { PageMessage } from "#/vault/session/index.ts";

/** @hime5 nicovault-extension.vault.state.placing.videos */
type Videos = readonly string[];

type Placed = ReturnType<typeof PageMessage.PlacedVideos>;

export const amountText = ({ length }: Videos): string => `${length.toLocaleString()} 本`;

/** @stability experimental */
export const putIn = ({ name, viewId }: View, videoIds: Videos): Placed => {
  const text = `「${name}」に ${amountText(videoIds)}を追加しました`;
  return PageMessage.PlacedVideos({ viewId, videoIds, decision: "pin", text });
};

/** @stability experimental */
export const letGo = ({ name, viewId }: View, videoIds: Videos): Placed => {
  const text = `「${name}」から ${amountText(videoIds)}を外しました`;
  return PageMessage.PlacedVideos({ viewId, videoIds, decision: "none", text });
};

/** @stability experimental */
export const takenOut = ({ isManual, model, view }: Showing, videoIds: Videos): Placed => {
  const { name, viewId } = view;
  if (model.tab === EXCLUDED) {
    const text = `「${name}」に ${amountText(videoIds)}を戻しました`;
    return PageMessage.PlacedVideos({ viewId, videoIds, decision: "none", text });
  }
  if (isManual) {
    return letGo(view, videoIds);
  }
  const text = `「${name}」から ${amountText(videoIds)}を外しました`;
  return PageMessage.PlacedVideos({ viewId, videoIds, decision: "exclude", text });
};

/** @hime5 extension.placing.dragged */
const DRAGGED = "application/x-nicovault-videos";

/** @hime5 extension.placing.accepts */
export const DROP_TARGET = { accepts: [DRAGGED], dropEffect: "copy" } as const;

export const dragged = (
  { selected }: Showing["model"],
  videoId: string,
): Readonly<Record<string, string>> => {
  if (selected.includes(videoId)) {
    return { [DRAGGED]: pipe(selected, Arr.join(" ")) };
  }
  return { [DRAGGED]: videoId };
};

const isVideoId = Schema.is(VideoId);

/** @stability experimental */
export const dropped = (view: View, data: Readonly<Partial<Record<string, string>>>): Placed =>
  putIn(view, pipe(data[DRAGGED] ?? "", Str.split(" "), Arr.filter(isVideoId)));
