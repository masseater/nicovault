import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { Digest } from "effect/crypto";
import { expect } from "vite-plus/test";

import { computePredicateHash } from "./predicate-hash.ts";

const hashOfChoice = (
  criteria: Readonly<Record<string, string>>,
): ReturnType<typeof computePredicateHash> =>
  computePredicateHash({
    modelId: "clef-flash",
    question: { type: "choice", instructions: "What is it?", criteria },
  });

layer(Digest.layerWebCrypto)("computePredicateHash", (it) => {
  it.effect("reads the same question in any key order and changes with its words", () =>
    Effect.gen(function* hashes() {
      const first = yield* hashOfChoice({ bgm: "music", talk: "speech" });
      const reordered = yield* hashOfChoice({ talk: "speech", bgm: "music" });
      const reworded = yield* hashOfChoice({ bgm: "music", talk: "speech only" });

      expect(first).toMatch(/^[0-9a-f]{64}$/u);
      expect(reordered).toBe(first);
      expect(reworded).not.toBe(first);
    }),
  );
});
