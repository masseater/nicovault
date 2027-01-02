import { Effect, Layer } from "effect";

import { backupIn } from "./backup-in.ts";
import { binding } from "./binding.ts";
import { judgmentsIn } from "./judgments/index.ts";
import { listsIn } from "./lists-in.ts";
import { settlingViews } from "./settling-views.ts";
import { vaultDbLayer } from "./vault-db/index.ts";
import { Vault } from "./vault.ts";
import { videosIn } from "./videos/index.ts";
import { watchingIn } from "./watching/index.ts";

/** @hime5 storage.vault.opened */
const opened = Effect.gen(function* opened() {
  const here = yield* binding;
  const settling = yield* settlingViews;
  const watching = yield* watchingIn(here);
  return Vault.of({
    ...watching,
    videos: videosIn(here),
    lists: listsIn(here, settling),
    judgments: judgmentsIn(here),
    backup: backupIn(here, settling),
  });
});

/** @hime5 storage.vault.vault-layer */
export const vaultLayer = Layer.effect(Vault, opened).pipe(Layer.provide(vaultDbLayer));
