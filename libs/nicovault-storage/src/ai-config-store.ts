import { StoredAiConfig } from "@nicovault/schema/ai-config";
import { Effect, Schema, Stream, pipe } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import { ExtensionArea } from "./extension-area.ts";

/** @hime5 storage.ai-config-store.key */
const AI_CONFIG_KEY = "aiConfig";

const decoded = Schema.decodeUnknownOption(StoredAiConfig);

export const aiConfigsOf = (
  area: ExtensionArea["Service"],
): Stream.Stream<ReturnType<typeof decoded>, AreaFailed> =>
  pipe(
    area.changes(AI_CONFIG_KEY),
    Stream.merge(Stream.make(AI_CONFIG_KEY)),
    Stream.mapEffect((key) => area.read(key), { concurrency: 1 }),
    Stream.map((stored) => decoded(stored)),
  );

export const readAiConfig = Effect.fn(function* readAiConfig() {
  const area = yield* ExtensionArea;
  const stored = yield* area.read(AI_CONFIG_KEY);
  return decoded(stored);
});

export const writeAiConfig = Effect.fn(function* writeAiConfig(config: typeof StoredAiConfig.Type) {
  const area = yield* ExtensionArea;
  const stored = yield* pipe(config, Schema.encodeEffect(StoredAiConfig));
  yield* area.write(AI_CONFIG_KEY, stored);
});

export const removeAiConfig = Effect.fn(function* removeAiConfig() {
  const area = yield* ExtensionArea;
  yield* area.remove(AI_CONFIG_KEY);
});
