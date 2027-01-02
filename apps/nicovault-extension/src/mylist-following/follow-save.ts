import { exclusively } from "@nicovault/storage/exclusively";
import { Array as Arr, Effect, Option, Order, Predicate, pipe } from "effect";

import { isFollowingMylist } from "./follow-mylist.ts";
import { register, unregister } from "./own-mylist.ts";
import { noteChange, settleChange, waitingChanges } from "./waiting-changes.ts";
import type { Change } from "./waiting-changes.ts";

/** @hime5 extension.follow-save.lock */
const LOCK = "nicovault-mylist";

/** @hime5 extension.follow-save.texts */
const TEXTS: Readonly<Record<string, string>> = {
  loggedOut:
    "ニコニコにログインしていないので、マイリストには入っていません。ログイン後に自動で入ります",
  itemsFull: "マイリストの上限に達しているので、Vault だけに保存しました",
  mylistsFull: "マイリストの数が上限に達しているので、Vault だけに保存しました",
};

/** @hime5 extension.follow-save.passing-text */
const PASSING_TEXT = "マイリストに反映できませんでした。次にニコニコを開いたときにやり直します";

/** @hime5 extension.follow-save.trouble */
type Trouble = Readonly<{ text: string; isPassing: boolean }>;

const troubleOf = (error: Effect.Error<ReturnType<typeof register>>): Trouble => {
  if (!Predicate.isTagged(error, "NiconicoFailed")) {
    return { text: `マイリストに反映できませんでした: ${error.message}`, isPassing: false };
  }
  const { code, isPassing, reason } = error;
  const unknown = pipe(
    Option.some(PASSING_TEXT),
    Option.filter(() => isPassing),
    Option.getOrElse(() => `マイリストに反映できませんでした: ${code}`),
  );
  return { text: TEXTS[reason] ?? unknown, isPassing };
};

const followed = Effect.fn(function* followed(change: Change) {
  const { isSaved, videoId } = change;
  const follow = { true: register, false: unregister }[`${isSaved}`];
  const trouble = yield* follow(videoId).pipe(Effect.flip, Effect.map(troubleOf), Effect.option);
  const waits = pipe(
    trouble,
    Option.filter(({ isPassing }) => isPassing),
  );
  if (Option.isSome(waits)) {
    return yield* Effect.fail(waits.value.text);
  }
  yield* settleChange(change);
  return pipe(
    trouble,
    Option.map(({ text }) => ({ videoId, text })),
  );
});

const newestFirst = Arr.sortWith(({ at }: Change) => at, Order.flip(Order.Number));

/**
 * @hime5 extension.follow-save.follow-waiting
 * @stability unstable
 */
export const followWaiting = waitingChanges.pipe(
  Effect.map(newestFirst),
  Effect.flatMap((changes) =>
    Effect.forEach(
      changes,
      (change: Change) =>
        followed(change).pipe(Effect.when(isFollowingMylist), Effect.map(Option.flatten)),
      { concurrency: 1 },
    ),
  ),
  Effect.map(Arr.getSomes),
  exclusively(LOCK),
);

/** @stability unstable */
export const followSave = Effect.fn(function* followSave(videoId: string, isSaved: boolean) {
  const isFollowing = yield* isFollowingMylist.pipe(Effect.orElseSucceed(() => false));
  if (!isFollowing) {
    return Option.none();
  }
  yield* noteChange(videoId, isSaved);
  return yield* followWaiting.pipe(
    Effect.map(Arr.findFirst((trouble) => trouble.videoId === videoId)),
    Effect.map(Option.map(({ text }) => text)),
    Effect.catch((error) => Effect.succeedSome(String(error))),
  );
});
