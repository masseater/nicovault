import { VideoId } from "@nicovault/schema";
import { Array as Arr, Effect, Option, Result, Schema, pipe } from "effect";
import { HttpClientResponse } from "effect/http";

import { explaining } from "./explain.ts";
import { API, apiClient } from "./niconico-client.ts";
import { SourceItem } from "./payload.ts";

/** @hime5 extension.fetch-likes.path */
export const LIKES_PATH = "/v1/users/me/likes";

/** @hime5 extension.fetch-likes.first-page */
const FIRST_PAGE = 1;

/** @hime5 extension.fetch-likes.reason */
const Reason = Schema.NullOr(Schema.String);

/** @hime5 extension.fetch-likes.summary */
const Summary = Schema.Struct({
  hasNext: Schema.Boolean,
  canGetNextPage: Schema.Boolean,
  getNextPageNgReason: Schema.optional(Reason),
});

/** @hime5 extension.fetch-likes.response */
const LikesResponse = Schema.Struct({
  data: Schema.Struct({ items: Schema.Array(Schema.Unknown), summary: Summary }),
});

/** @hime5 extension.fetch-likes.liked-item */
const LikedItem = Schema.Struct({
  status: SourceItem.fields.status,
  likedAt: Schema.String,
  video: Schema.Struct({ id: VideoId, ...SourceItem.fields.video.fields }),
});

const decodeLiked = Schema.decodeUnknownResult(LikedItem);

export const readLiked = (
  item: unknown,
): Result.Result<typeof SourceItem.Type, Readonly<{ message: string }>> =>
  pipe(
    decodeLiked(item),
    Result.map(({ likedAt, status, video }) => ({
      watchId: video.id,
      addedAt: likedAt,
      status,
      video,
    })),
  );

/** @stability unstable */
export const likesPage = Effect.fn(function* likesPage(path: string, page: number) {
  const client = yield* apiClient;
  const response = yield* client.get(`${API}${path}`, { urlParams: { page } });
  const { data } = yield* response.pipe(HttpClientResponse.schemaBodyJson(LikesResponse));
  const { canGetNextPage, getNextPageNgReason, hasNext } = data.summary;
  const cut = pipe(
    Option.some(`これより前はニコニコが返しません ${getNextPageNgReason ?? ""}`),
    Option.filter(() => hasNext && !canGetNextPage),
    Option.toArray,
  );
  return { items: data.items, hasNext: hasNext && canGetNextPage, cut };
});

/** @stability unstable */
export const fetchLikedAt = Effect.fn(function* fetchLikedAt(videoId: string) {
  const { items } = yield* likesPage(LIKES_PATH, FIRST_PAGE);
  const liked = pipe(
    items,
    Arr.map((item) => decodeLiked(item)),
    Arr.getSuccesses,
    Arr.findFirst(({ video }) => video.id === videoId),
  );
  return pipe(
    liked,
    Option.map(({ likedAt }) => Date.parse(likedAt)),
  );
}, Effect.catchTags(explaining));
