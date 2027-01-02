import type { Vault } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Layer, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import type { HttpClient } from "effect/http";

import { aiStatuses } from "./ai-statuses.ts";
import { forgetSettings, readSettings, saveSettings } from "./change-settings.ts";
import { Judge } from "./judge.ts";
import { runApprovedBatch } from "./judgment-runner.ts";
import { permissionGateLayer } from "./permission-gate.ts";
import type { PermissionGate } from "./permission-gate.ts";

/** @hime5 nicovault-extension.judge.judge-layer.needs */
type Needs = Vault | ExtensionArea | PermissionGate | HttpClient.HttpClient;

/** @hime5 extension.judge-layer.judge-layer */
export const judgeLayer = Layer.effect(
  Judge,
  Effect.context<Needs>().pipe(
    Effect.map((context) => {
      const bound =
        <Wants extends readonly unknown[], Value, Failure>(
          ask: (...wants: Wants) => Effect.Effect<Value, Failure, Needs>,
        ) =>
        (...wants: Wants): Effect.Effect<Value, Failure> =>
          ask(...wants).pipe(Effect.provideContext(context));
      return {
        statuses: aiStatuses.pipe(Stream.provideContext(context)),
        answer: bound(runApprovedBatch),
        settings: {
          read: readSettings.pipe(Effect.provideContext(context)),
          save: bound(saveSettings),
          forget: forgetSettings.pipe(Effect.provideContext(context)),
        },
      };
    }),
  ),
).pipe(Layer.provide([permissionGateLayer, FetchHttpClient.layer]));
