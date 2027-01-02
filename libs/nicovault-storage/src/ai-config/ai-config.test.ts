import { layer } from "@effect/vitest";
import { Effect, Option, Redacted } from "effect";
import { expect } from "vite-plus/test";

import { freshVault } from "#/samples/index.ts";
import { exportBackup } from "#/vault/index.ts";

import { readAiConfig, removeAiConfig, writeAiConfig } from "./index.ts";

/** @hime5 storage.ai-config-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 storage.ai-config-test.key */
const KEY = "secret-of-the-owner";

/** @hime5 storage.ai-config-test.configured */
const configured = writeAiConfig({
  cloudflare: NOTHING,
  typesafe: { apiKey: Redacted.make(KEY) },
  concurrency: 4,
});

layer(freshVault, { buildPerTest: true })("settings of the decision models", (it) => {
  it.effect("keep the key until they are removed", () =>
    Effect.gen(function* kept() {
      yield* configured;
      const config = yield* readAiConfig;
      const { typesafe } = yield* Effect.fromOption(config);
      const { apiKey } = yield* Effect.fromNullishOr(typesafe);
      yield* removeAiConfig;
      const removed = yield* readAiConfig;

      expect(Redacted.value(apiKey)).toBe(KEY);
      expect(removed).toStrictEqual(Option.none());
    }),
  );

  it.effect("stay out of backups", () =>
    Effect.gen(function* secret() {
      yield* configured;
      const text = yield* exportBackup();

      expect(text).not.toContain(KEY);
    }),
  );
});
