import { VideoId } from "@nicovault/schema";
import { Array as Arr, Effect, Random, Schema } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/page/session/index.ts";
import { tellWorker } from "#/worker-protocol/index.ts";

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
    yield* tellWorker({ _tag: "StartPlaying", name, videoIds: ordered });
    return PageMessage.DidWork();
  },
  Effect.tapError(Effect.logWarning),
  Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "再生を始められませんでした" })),
);

/**
 * @hime5 extension.play-videos.play-videos-layer
 * @stability experimental
 */
export const playVideosLayer = PlayVideos.toLayer(Effect.succeed(started));
