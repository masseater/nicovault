import { Vault } from "@nicovault/storage";
import { Effect, Layer } from "effect";

import { changeVaultLayer } from "./change-vault.ts";
import { saveDraftLayer } from "./drafts/index.ts";

/** @hime5 extension.lists-layer.saved-ids-layer */
const savedIdsLayer = Vault.pipe(
  Effect.flatMap(({ projectSavedIds }) => projectSavedIds),
  Effect.ignore({ log: "Warn" }),
  Effect.forkScoped,
  Layer.effectDiscard,
);

/**
 * @hime5 extension.lists-layer.lists-layer
 * @stability experimental
 */
export const listsLayer = Layer.mergeAll(changeVaultLayer, saveDraftLayer, savedIdsLayer);
