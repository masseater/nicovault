import { Array as Arr, Effect, Record, Schema, String as Str, pipe } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import { ExtensionArea } from "./extension-area.ts";
import { storedValue } from "./stored-value.ts";
import type { StoredValue } from "./stored-value.ts";

export type StoredEntries<Value> = Readonly<{
  entry: (id: string) => StoredValue<Value>;
  readAll: Effect.Effect<readonly Value[], AreaFailed, ExtensionArea>;
  clear: Effect.Effect<void, AreaFailed, ExtensionArea>;
}>;

export const storedEntries = <Value, Encoded>(
  prefix: string,
  schema: Schema.Codec<Value, Encoded>,
): StoredEntries<Value> => {
  const decoded = Schema.decodeUnknownOption(schema);
  const held = ExtensionArea.pipe(
    Effect.flatMap(({ readAll }) => readAll),
    Effect.map(Record.filter((_value, key) => pipe(key, Str.startsWith(prefix)))),
  );
  return {
    entry: (id) => storedValue(`${prefix}${id}`, schema),
    readAll: held.pipe(
      Effect.map((stored) =>
        pipe(
          Record.values(stored),
          Arr.map((value) => decoded(value)),
          Arr.getSomes,
        ),
      ),
    ),
    clear: Effect.gen(function* clear() {
      const area = yield* ExtensionArea;
      const stored = yield* held;
      yield* Effect.forEach(Record.keys(stored), (key) => area.remove(key), {
        concurrency: 1,
        discard: true,
      });
    }),
  };
};
