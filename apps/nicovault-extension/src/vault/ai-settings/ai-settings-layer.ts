import { Layer } from "effect";

import { changeAiConfigLayer } from "./change-ai-config.ts";
import { watchAiStatusLayer } from "./watch-ai-status.ts";

/**
 * @hime5 extension.ai-settings-layer.ai-settings-layer
 * @stability experimental
 */
export const aiSettingsLayer = Layer.mergeAll(changeAiConfigLayer, watchAiStatusLayer);
