import { storedEntries } from "@nicovault/storage/extension-area";
import { Clock, Effect, Option, Schema, pipe } from "effect";

/** @hime5 extension.waiting-changes.waiting-change */
const WaitingChange = Schema.Struct({
  videoId: Schema.String,
  isSaved: Schema.Boolean,
  at: Schema.Int,
});

export type Change = typeof WaitingChange.Type;

/** @hime5 extension.waiting-changes.stored-changes */
const storedChanges = storedEntries("mylistChange:", WaitingChange);

/** @hime5 extension.waiting-changes.waiting-changes */
export const waitingChanges = storedChanges.readAll;

/** @hime5 extension.waiting-changes.forget-changes */
export const forgetChanges = storedChanges.clear;

export const noteChange = Effect.fn(function* noteChange(videoId: string, isSaved: boolean) {
  const at = yield* Clock.currentTimeMillis;
  yield* storedChanges.entry(videoId).write({ videoId, isSaved, at });
});

export const settleChange = Effect.fn(function* settleChange({ at, videoId }: Change) {
  const entry = storedChanges.entry(videoId);
  const latest = yield* entry.read;
  const isSame = pipe(
    latest,
    Option.exists((known) => known.at === at),
  );
  if (isSame) {
    yield* entry.remove;
  }
});
