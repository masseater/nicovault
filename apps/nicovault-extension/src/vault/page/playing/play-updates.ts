import { Array as Arr, Option, pipe } from "effect";

import { listIn, shownIn } from "#/vault/page/catalog/index.ts";
import type { Showing, ViewEntry } from "#/vault/page/catalog/index.ts";
import { VaultPageDef } from "#/vault/page/session/index.ts";

import { PlayVideos } from "./play-videos.ts";

const titleOf = ({ model, view }: Showing): string => {
  if (model.search === "") {
    return view.name;
  }
  return `「${model.search}」の検索結果`;
};

const playing = (
  name: string,
  entries: readonly ViewEntry[],
  isShuffled: boolean,
): ReturnType<typeof PlayVideos.make> => {
  const videoIds = pipe(
    entries,
    Arr.filter(({ video }) => !video.isDeletedOnRemote),
    Arr.map(({ video }) => video.videoId),
  );
  return PlayVideos.make({ name, videoIds, isShuffled });
};

/**
 * @hime5 extension.play-updates.play-updates
 * @stability experimental
 */
export const playUpdates = {
  PlayedShown: VaultPageDef.update("PlayedShown", (step, { isShuffled }) =>
    pipe(
      shownIn(step),
      Option.match({
        onNone: () => step.model,
        onSome: (showed) => step.run(playing(titleOf(showed), showed.entries, isShuffled)),
      }),
    ),
  ),
  PlayedFrom: VaultPageDef.update("PlayedFrom", (step, { videoId }) =>
    pipe(
      shownIn(step),
      Option.match({
        onNone: () => step.model,
        onSome: (showed) => {
          const entries = pipe(
            showed.entries,
            Arr.dropWhile(({ video }) => video.videoId !== videoId),
          );
          return step.run(playing(titleOf(showed), entries, false));
        },
      }),
    ),
  ),
  PlayedView: VaultPageDef.update("PlayedView", (step, { viewId }) =>
    pipe(
      shownIn(step),
      Option.match({
        onNone: () => step.model,
        onSome: (showed) => {
          const { matched, view } = listIn(showed, viewId);
          return step.run(playing(view.name, matched, false));
        },
      }),
    ),
  ),
};
