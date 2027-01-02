import { layer } from "@effect/vitest";
import { Vault, vaultLayer } from "@nicovault/storage";
import { ExtensionArea } from "@nicovault/storage/extension-area";
import { freshOrigin } from "@nicovault/storage/samples";
import { Effect, Option, Redacted, Layer } from "effect";
import { expect } from "vite-plus/test";

import { storedConfig } from "./stored-ai-config.ts";

/** @hime5 extension.stored-ai-config-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 extension.stored-ai-config-test.key */
const KEY = "secret-of-the-owner";

/** @hime5 extension.stored-ai-config-test.configured */
const configured = storedConfig.write({
  cloudflare: NOTHING,
  typesafe: { apiKey: Redacted.make(KEY) },
  concurrency: 4,
});

layer(vaultLayer.pipe(Layer.provideMerge(freshOrigin)), { buildPerTest: true })(
  "settings of the decision models",
  (it) => {
    it.effect("keep the key until they are removed", () =>
      Effect.gen(function* kept() {
        yield* configured;
        const config = yield* storedConfig.read;
        const { typesafe } = yield* Effect.fromOption(config);
        const { apiKey } = yield* Effect.fromNullishOr(typesafe);
        yield* storedConfig.remove;
        const removed = yield* storedConfig.read;

        expect(Redacted.value(apiKey)).toBe(KEY);
        expect(removed).toStrictEqual(Option.none());
      }),
    );

    it.effect("stay out of backups", () =>
      Effect.gen(function* secret() {
        yield* configured;
        const { backup } = yield* Vault;
        const text = yield* backup.write({});

        expect(text).not.toContain(KEY);
      }),
    );

    it.effect("keep the key that an installed extension has stored", () =>
      Effect.gen(function* keys() {
        yield* configured;
        const area = yield* ExtensionArea;
        const stored = yield* area.readAll;

        expect(stored).toStrictEqual({
          aiConfig: { cloudflare: NOTHING, typesafe: { apiKey: KEY }, concurrency: 4 },
        });
      }),
    );
  },
);
