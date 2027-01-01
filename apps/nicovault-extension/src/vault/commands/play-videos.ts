import { ContentRequest, VideoId } from "@nicovault/schema";
import { Array as Arr, Effect, Random, Schema } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/state/index.ts";

import { askWorker } from "./ask-worker.ts";

/** @stability experimental */
export class PlayVideos extends Command.Service<PlayVideos>()("nicovault/PlayVideos", {
  args: { name: Schema.String, videoIds: Schema.Array(VideoId), isShuffled: Schema.Boolean },
  success: PageMessage,
  mode: "switch",
}) {}

const orderOf = (videoIds: readonly string[], isShuffled: boolean): Effect.Effect<string[]> => {
  if (isShuffled) {
    return Random.shuffle(videoIds);
  }
  return Effect.succeed(Arr.copy(videoIds));
};

const started = Effect.fn(
  function* started({
    isShuffled,
    name,
    videoIds,
  }: Readonly<{ name: string; videoIds: readonly string[]; isShuffled: boolean }>) {
    const ordered = yield* orderOf(videoIds, isShuffled);
    const message = yield* Schema.encodeEffect(ContentRequest)({
      _tag: "StartPlaying",
      name,
      videoIds: ordered,
    });
    return yield* askWorker(message);
  },
  Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "再生を始められませんでした" })),
);

/**
 * @hime5 extension.play-videos.play-videos-layer
 * @stability experimental
 */
export const playVideosLayer = PlayVideos.toLayer(Effect.succeed(started));
