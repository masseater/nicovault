import { Array as Arr, Option, pipe } from "effect";

import { PlayVideos } from "#/vault/commands/index.ts";
import type { ViewEntry } from "#/vault/data/index.ts";
import { VaultPageDef } from "#/vault/page/page-def.ts";
import { entriesIn, showing } from "#/vault/state/index.ts";
import type { Showing } from "#/vault/state/index.ts";

import { shownIn } from "./shown-in.ts";

const titleOf = ({ model, view }: Showing): string => {
  if (model.search === "") {
    return view.name;
  }
  return `「${model.search}」の検索結果`;
};

const playing = (
  showed: Showing,
  entries: readonly ViewEntry[],
  isShuffled: boolean,
): ReturnType<typeof PlayVideos.make> => {
  const videoIds = pipe(
    entries,
    Arr.filter(({ video }) => !video.isDeletedOnRemote),
    Arr.map(({ video }) => video.videoId),
  );
  return PlayVideos.make({ name: titleOf(showed), videoIds, isShuffled });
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
        onSome: (showed) => step.run(playing(showed, entriesIn(showed), isShuffled)),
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
            entriesIn(showed),
            Arr.dropWhile(({ video }) => video.videoId !== videoId),
          );
          return step.run(playing(showed, entries, false));
        },
      }),
    ),
  ),
  PlayedView: VaultPageDef.update("PlayedView", (step, { viewId }) =>
    pipe(
      shownIn(step),
      Option.match({
        onNone: () => step.model,
        onSome: ({ snapshot }) => {
          const showed = showing({ ...step.model, viewId, search: "" }, snapshot);
          return step.run(playing(showed, showed.result.matched, false));
        },
      }),
    ),
  ),
};
