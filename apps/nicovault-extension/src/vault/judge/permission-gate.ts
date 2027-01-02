import { Array as Arr, Context, Effect, Layer, pipe } from "effect";

import { JudgeFailed } from "./judge-failed.ts";
import { PROVIDERS } from "./provider.ts";
import type { Provider } from "./provider.ts";

const denied = (): JudgeFailed => JudgeFailed.make({ reason: "denied" });

export class PermissionGate extends Context.Service<
  PermissionGate,
  Readonly<{
    granted: (provider: Provider) => Effect.Effect<boolean, JudgeFailed>;
    ask: (providers: readonly Provider[]) => Effect.Effect<boolean, JudgeFailed>;
    revoke: Effect.Effect<boolean, JudgeFailed>;
  }>
>()("nicovault-extension/vault/judge/permission-gate/PermissionGate") {}

/** @hime5 extension.permission-gate.permission-gate-layer */
export const permissionGateLayer = Layer.succeed(PermissionGate, {
  granted: (provider) =>
    Effect.tryPromise({
      try: () => chrome.permissions.contains({ origins: [PROVIDERS[provider].origin] }),
      catch: denied,
    }),
  ask: (providers) => {
    const origins = pipe(
      providers,
      Arr.map((provider) => PROVIDERS[provider].origin),
    );
    return Effect.tryPromise({
      try: () => chrome.permissions.request({ origins }),
      catch: denied,
    });
  },
  revoke: Effect.tryPromise({
    try: () =>
      chrome.permissions.remove({
        origins: [PROVIDERS.cloudflare.origin, PROVIDERS.typesafe.origin],
      }),
    catch: denied,
  }),
});

export const allow = Effect.fn(function* allow(providers: readonly Provider[]) {
  const gate = yield* PermissionGate;
  const missing = yield* Effect.filter(
    providers,
    (provider) => gate.granted(provider).pipe(Effect.map((isGranted) => !isGranted)),
    { concurrency: "unbounded" },
  );
  if (Arr.isReadonlyArrayEmpty(missing)) {
    return true;
  }
  return yield* gate.ask(missing).pipe(Effect.filterOrFail((isAccepted) => isAccepted, denied));
});
