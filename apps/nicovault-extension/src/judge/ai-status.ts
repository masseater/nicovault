import { Effect, Option, Queue, Schema, Stream, pipe } from "effect";

import { BLANK_SETTINGS } from "./ai-settings.ts";
import { PermissionGate } from "./permission-gate.ts";
import { SettingsFailed } from "./settings-failed.ts";
import { storedConfig } from "./stored-ai-config.ts";

/** @hime5 extension.ai-status.ai-status */
export const AiStatus = Schema.Struct({
  cloudflare: Schema.Boolean,
  typesafe: Schema.Boolean,
  concurrency: Schema.Int,
});

/** @hime5 extension.ai-status.permission-changes */
const permissionChanges = Stream.callback<string>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const listener = (): void => {
        Queue.offerUnsafe(queue, "changed");
      };
      chrome.permissions.onAdded.addListener(listener);
      chrome.permissions.onRemoved.addListener(listener);
      Queue.offerUnsafe(queue, "first");
      return listener;
    }),
    (listener) =>
      Effect.sync(() => {
        chrome.permissions.onAdded.removeListener(listener);
        chrome.permissions.onRemoved.removeListener(listener);
      }),
  ),
);

/** @hime5 extension.ai-status.ai-statuses */
export const aiStatuses = pipe(
  storedConfig.values,
  Stream.zipLatest(permissionChanges),
  Stream.mapEffect(
    Effect.fn(function* status([config]) {
      const gate = yield* PermissionGate;
      const isCloudflareGranted = yield* gate.granted("cloudflare");
      const isTypesafeGranted = yield* gate.granted("typesafe");
      const { cloudflare, concurrency, typesafe } = Option.getOrElse(config, () => ({
        cloudflare: false,
        typesafe: false,
        concurrency: BLANK_SETTINGS.concurrency,
      }));
      return {
        cloudflare: Boolean(cloudflare) && isCloudflareGranted,
        typesafe: Boolean(typesafe) && isTypesafeGranted,
        concurrency,
      };
    }),
    { concurrency: 1 },
  ),
  Stream.mapError(() => SettingsFailed.make({ reason: "unstored" })),
);
