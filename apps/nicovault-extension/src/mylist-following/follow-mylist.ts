import { storedValue } from "@nicovault/storage/extension-area";
import { Effect, Option, Schema, Stream } from "effect";

import { forgetChanges, noteChange } from "./waiting-changes.ts";

/** @hime5 extension.follow-mylist.stored */
const stored = storedValue("followsMylist", Schema.Boolean);

/** @hime5 extension.follow-mylist.or-off */
const orOff = Option.getOrElse(() => false);

/** @hime5 extension.follow-mylist.is-following-mylist */
export const isFollowingMylist = stored.read.pipe(Effect.map(orOff));

/** @hime5 extension.follow-mylist.mylist-following */
export const mylistFollowing = stored.values.pipe(Stream.map(orOff));

export const followMylist = Effect.fn(function* followMylist(follows: boolean) {
  yield* forgetChanges;
  yield* stored.write(follows);
});

export const adoptFollowing = Effect.fn(function* adoptFollowing(follows: boolean) {
  const chosen = yield* stored.read;
  if (Option.isNone(chosen)) {
    yield* stored.write(follows);
  }
});

/** @hime5 extension.follow-mylist.one-by-one */
const ONE_BY_ONE = { concurrency: 1, discard: true } as const;

export const noteChanges = Effect.fn(function* noteChanges(
  videoIds: readonly string[],
  isSaved: boolean,
) {
  const isFollowing = yield* isFollowingMylist;
  if (isFollowing) {
    yield* Effect.forEach(videoIds, (videoId) => noteChange(videoId, isSaved), ONE_BY_ONE);
  }
});
