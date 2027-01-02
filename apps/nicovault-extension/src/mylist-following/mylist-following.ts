import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Context, Effect, Layer, Stream } from "effect";
import type { Option } from "effect";

import type { Niconico } from "#/niconico/index.ts";

import { adoptFollowing, followMylist, mylistFollowing, noteChanges } from "./follow-mylist.ts";
import { followSave, followWaiting } from "./follow-save.ts";
import { FollowingFailed } from "./following-failed.ts";

type Done<Value = void> = Effect.Effect<Value, FollowingFailed>;

export class MylistFollowing extends Context.Service<
  MylistFollowing,
  Readonly<{
    isOn: Stream.Stream<boolean, FollowingFailed>;
    turn: (isOn: boolean) => Done;
    adopt: (isOn: boolean) => Done;
    follow: (videoId: string, isSaved: boolean) => Done<Option.Option<string>>;
    followLater: (videoIds: readonly string[], isSaved: boolean) => Done;
    catchUp: Done;
  }>
>()("nicovault-extension/mylist-following/mylist-following/MylistFollowing") {}

/** @hime5 nicovault-extension.mylist-following.mylist-following.needs */
type Needs = ExtensionArea | Niconico;

const failed = (cause: unknown): FollowingFailed => FollowingFailed.make({ cause });

/** @hime5 extension.mylist-following.mylist-following-layer */
export const mylistFollowingLayer = Layer.effect(
  MylistFollowing,
  Effect.context<Needs>().pipe(
    Effect.map((context) => {
      const bound =
        <Wants extends readonly unknown[], Value, Failure>(
          ask: (...wants: Wants) => Effect.Effect<Value, Failure, Needs>,
        ) =>
        (...wants: Wants): Done<Value> =>
          ask(...wants).pipe(Effect.mapError(failed), Effect.provideContext(context));
      return {
        isOn: mylistFollowing.pipe(Stream.mapError(failed), Stream.provideContext(context)),
        turn: bound(followMylist),
        adopt: bound(adoptFollowing),
        follow: bound(followSave),
        followLater: bound(noteChanges),
        catchUp: bound(() => followWaiting)().pipe(Effect.asVoid),
      };
    }),
  ),
);
