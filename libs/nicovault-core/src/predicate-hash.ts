import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, Effect, Order, Predicate, Record, Schema, pipe } from "effect";
import { Digest } from "effect/crypto";

const keyOf = ([key]: readonly [string, unknown]): string => key;

const sortedKeys = (value: unknown): unknown => {
  if (Arr.isArray(value)) {
    return pipe(value, Arr.map(sortedKeys));
  }
  if (Predicate.isReadonlyObject(value)) {
    return pipe(
      Record.toEntries(value),
      Arr.sortWith(keyOf, Order.String),
      Arr.map(([key, item]) => [key, sortedKeys(item)] as const),
      Record.fromEntries,
    );
  }
  return value;
};

const canonicalJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

/** @stability unstable */
export const computePredicateHash = Effect.fn(function* computePredicateHash({
  modelId,
  question,
}: Pick<typeof PredicateSpec.Type, "modelId" | "question">) {
  const { digestHex } = yield* Digest.Digest;
  const canonical = yield* canonicalJson(sortedKeys({ version: 1, modelId, question })).pipe(
    Effect.orDie,
  );
  return yield* digestHex(Digest.sha256, new TextEncoder().encode(canonical));
});
