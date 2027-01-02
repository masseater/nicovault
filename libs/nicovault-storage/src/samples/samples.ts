import { Effect, Layer, PubSub, Ref, Stream } from "effect";

import { ExtensionArea } from "#/extension-area/index.ts";
import { vaultDbLayer } from "#/vault-db/index.ts";

/** @hime5 storage.fresh-vault-fixture.memory-area */
const memoryArea = Layer.effect(
  ExtensionArea,
  Effect.gen(function* memoryArea() {
    const held = yield* Ref.make<Readonly<Record<string, unknown>>>({});
    const changed = yield* PubSub.unbounded<string>();
    const put = Effect.fn(function* put(key: string, value: unknown) {
      yield* Ref.update(held, (rows) => ({ ...rows, [key]: value }));
      yield* changed.pipe(PubSub.publish(key));
    });
    return ExtensionArea.of({
      readAll: Ref.get(held),
      read: (key) => Ref.get(held).pipe(Effect.map((rows) => rows[key])),
      write: put,
      remove: (key) => put(key, false),
      changes: (key) =>
        Stream.fromPubSub(changed).pipe(Stream.filter((written) => written === key)),
    });
  }),
);

/** @hime5 storage.fresh-vault-fixture.emptied */
const emptied = Effect.callback<string>((resume) => {
  const request = globalThis.indexedDB.deleteDatabase("nicovault");
  request.addEventListener("success", () => {
    resume(Effect.succeed(request.readyState));
  });
});

/** @hime5 storage.fresh-vault-fixture.fresh-vault */
export const freshVault = Layer.effectDiscard(emptied).pipe(
  Layer.provideMerge(memoryArea),
  (before) => vaultDbLayer.pipe(Layer.provideMerge(before)),
);
