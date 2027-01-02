import type { Cause } from "effect";
import { Context, Effect, Layer, Queue, Stream } from "effect";

import { AreaFailed } from "./area-failed.ts";

export class ExtensionArea extends Context.Service<
  ExtensionArea,
  Readonly<{
    readAll: Effect.Effect<Readonly<Record<string, unknown>>, AreaFailed>;
    read: (key: string) => Effect.Effect<unknown, AreaFailed>;
    write: (key: string, value: unknown) => Effect.Effect<void, AreaFailed>;
    remove: (key: string) => Effect.Effect<void, AreaFailed>;
    changes: (key: string) => Stream.Stream<string>;
  }>
>()("@nicovault/storage/extension-area/extension-area/ExtensionArea") {}

const failed = (cause: unknown): AreaFailed => AreaFailed.make({ cause });

type Changed = Parameters<typeof chrome.storage.local.onChanged.addListener>[0];

const tellingOf =
  (queue: Queue.Enqueue<string, Cause.Done>, key: string): Changed =>
  (changes) => {
    if (key in changes) {
      Queue.offerUnsafe(queue, key);
    }
  };

const changesOf = (key: string): Stream.Stream<string> =>
  Stream.callback((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const listener = tellingOf(queue, key);
        chrome.storage.local.onChanged.addListener(listener);
        return listener;
      }),
      (listener) =>
        Effect.sync(() => {
          chrome.storage.local.onChanged.removeListener(listener);
        }),
    ),
  );

/** @hime5 storage.extension-area.stored */
type Stored = Readonly<Record<string, unknown>>;

/** @hime5 storage.extension-area.extension-area-layer */
export const extensionAreaLayer = Layer.succeed(ExtensionArea, {
  readAll: Effect.tryPromise({
    try: (): Promise<Stored> => chrome.storage.local.get(),
    catch: failed,
  }),
  read: (key) =>
    Effect.tryPromise({
      try: (): Promise<Stored> => chrome.storage.local.get(key),
      catch: failed,
    }).pipe(Effect.map((found) => found[key])),
  write: (key, value) =>
    Effect.tryPromise({ try: () => chrome.storage.local.set({ [key]: value }), catch: failed }),
  remove: (key) =>
    Effect.tryPromise({ try: () => chrome.storage.local.remove(key), catch: failed }),
  changes: changesOf,
});
