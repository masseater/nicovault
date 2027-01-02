import { Effect } from "effect";

import { askViews, tellWorker } from "#/worker-protocol/index.ts";

import { markPicked, showViews } from "./view-picker.ts";
import type { Picked } from "./view-picker.ts";

export const putInView = Effect.fn(function* putInView(picked: Picked) {
  yield* tellWorker({ _tag: "PutInView", ...picked });
  markPicked(globalThis.document, picked);
});

export const createView = Effect.fn(function* createView(videoId: string, name: string) {
  const views = yield* askViews({ _tag: "CreateView", name, videoId });
  showViews(globalThis.document, videoId, views);
});

/** @hime5 extension.ask-worker.open-vault */
export const openVault = tellWorker({ _tag: "OpenVaultTab" });

/** @hime5 extension.ask-worker.open-import */
export const openImport = tellWorker({ _tag: "OpenImport" });
