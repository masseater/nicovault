import { StoredAiConfig } from "@nicovault/schema/ai-config";
import { Effect, Stream } from "effect";

import { storedValue } from "#/extension-area/index.ts";
import type { ExtensionArea } from "#/extension-area/index.ts";

/** @hime5 storage.ai-config.stored-config */
const storedConfig = storedValue("aiConfig", StoredAiConfig);

/** @hime5 storage.ai-config.read-ai-config */
export const readAiConfig = storedConfig.read;

/** @hime5 storage.ai-config.remove-ai-config */
export const removeAiConfig = storedConfig.remove;

/** @hime5 storage.ai-config.write-ai-config */
export const writeAiConfig = storedConfig.write;

/** @hime5 storage.ai-config.watch-ai-config */
export const watchAiConfig = Effect.context<ExtensionArea>().pipe(
  Effect.map((context) => storedConfig.values.pipe(Stream.provideContext(context))),
);
