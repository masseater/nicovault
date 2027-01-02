import { Effect, Queue, Record, Schema, Stream } from "effect";

import { StoreName } from "./tables.ts";

/** @hime5 storage.sync-channel.name */
const CHANNEL = "nicovault-sync";

/** @hime5 storage.sync-channel.vault-mutated */
const VaultMutated = Schema.TaggedStruct("VaultMutated", { scope: Schema.Array(StoreName) });

const isVaultMutated = Schema.is(VaultMutated);

/** @hime5 storage.sync-channel.channel */
const channel = Effect.acquireRelease(
  Effect.sync(() => new BroadcastChannel(CHANNEL)),
  (opened) =>
    Effect.sync(() => {
      opened.close();
    }),
);

export const announce = Effect.fn(function* announce(scope: readonly (typeof StoreName.Type)[]) {
  const opened = yield* channel;
  const send = opened.postMessage.bind(opened);
  send(VaultMutated.make({ scope }));
}, Effect.scoped);

export const mutations: Stream.Stream<readonly (typeof StoreName.Type)[]> = Stream.callback(
  Effect.fn(function* listen(queue) {
    const opened = yield* channel;
    opened.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (isVaultMutated(data)) {
        Queue.offerUnsafe(queue, data.scope);
      }
    });
    Queue.offerUnsafe(queue, Record.values(StoreName.enums));
  }),
);
