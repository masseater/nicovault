import type { VideoRecord } from "@nicovault/schema";
import { Context } from "effect";
import type { Effect, Option, Stream } from "effect";

import type { NiconicoFailed } from "./niconico-failed.ts";
import type { SourceList } from "./source-list.ts";
import type { VideoGone } from "./video-gone.ts";

type Video = typeof VideoRecord.Type;

/** @hime5 extension.fetch-lists.listed */
export type Listed = Readonly<{
  videos: readonly Video[];
  troubles: readonly string[];
}>;

type Asked<Value> = Effect.Effect<Value, NiconicoFailed>;

export class Niconico extends Context.Service<
  Niconico,
  Readonly<{
    video: (videoId: string) => Effect.Effect<Video, VideoGone | NiconicoFailed>;
    likedAt: (videoId: string) => Asked<Option.Option<number>>;
    videosIn: (source: typeof SourceList.Type) => Stream.Stream<Listed, NiconicoFailed>;
    mylists: Readonly<{
      all: Asked<readonly (typeof SourceList.cases.Mylist.Type)[]>;
      create: (name: string) => Asked<number>;
      put: (mylistId: number, videoId: string) => Asked<void>;
      takeOut: (mylistId: number, videoId: string) => Asked<void>;
    }>;
  }>
>()("nicovault-extension/niconico/niconico") {}
