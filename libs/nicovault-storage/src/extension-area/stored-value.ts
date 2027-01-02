import { Effect, Schema, Stream } from "effect";
import type { Option } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import { ExtensionArea } from "./extension-area.ts";

export type StoredValue<Value> = Readonly<{
  read: Effect.Effect<Option.Option<Value>, AreaFailed, ExtensionArea>;
  write: (value: Value) => Effect.Effect<void, AreaFailed | Schema.SchemaError, ExtensionArea>;
  remove: Effect.Effect<void, AreaFailed, ExtensionArea>;
  values: Stream.Stream<Option.Option<Value>, AreaFailed, ExtensionArea>;
}>;

export const storedValue = <Value, Encoded>(
  key: string,
  schema: Schema.Codec<Value, Encoded>,
): StoredValue<Value> => {
  const decoded = Schema.decodeUnknownOption(schema);
  const encoded = Schema.encodeEffect(schema);
  const read = ExtensionArea.pipe(
    Effect.flatMap((area) => area.read(key)),
    Effect.map((stored) => decoded(stored)),
  );
  return {
    read,
    write: Effect.fn(function* write(value) {
      const area = yield* ExtensionArea;
      const stored = yield* encoded(value);
      yield* area.write(key, stored);
    }),
    remove: ExtensionArea.pipe(Effect.flatMap((area) => area.remove(key))),
    values: ExtensionArea.pipe(
      Effect.map((area) => area.changes(key)),
      Stream.unwrap,
      Stream.merge(Stream.make(key)),
      Stream.mapEffect(() => read, { concurrency: 1 }),
    ),
  };
};
