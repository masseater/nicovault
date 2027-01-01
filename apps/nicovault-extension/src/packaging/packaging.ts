import { fileURLToPath } from "node:url";

import { layer } from "@effect/platform-node/NodeServices";
import { Array as Arr, Effect, FileSystem, Path, Record, Schema, pipe } from "effect";
import { zipSync } from "fflate";
import { build } from "vite-plus";
import type { Plugin } from "vite-plus";

import { MANIFEST } from "#/manifest.ts";

/** @hime5 extension.extension-files.manifest-text */
const ManifestText = Schema.fromJsonString(Schema.Unknown);

const contentScript = Effect.fn(function* contentScript(root: string, outDir: string) {
  yield* Effect.promise(() =>
    build({
      root,
      configFile: false,
      publicDir: false,
      logLevel: "warn",
      build: {
        outDir,
        emptyOutDir: false,
        target: "chrome140",
        lib: {
          entry: fileURLToPath(new URL("../content/content-niconico.ts", import.meta.url)),
          formats: ["iife"],
          name: "nicovault",
          fileName: () => "content-niconico.js",
        },
      },
    }),
  );
});

const packed = Effect.fn(function* packed(unpacked: string) {
  const files = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const names = yield* files.readDirectory(unpacked, { recursive: true });
  const read = yield* Effect.forEach(
    names,
    Effect.fn(function* read(name) {
      const file = path.join(unpacked, name);
      const { type } = yield* files.stat(file);
      if (type !== "File") {
        return [];
      }
      const bytes = yield* files.readFile(file);
      return [[name, bytes] as const];
    }),
    { concurrency: "unbounded" },
  );
  const archive = pipe(read, Arr.flatten, Record.fromEntries, zipSync);
  yield* files.writeFile(path.join(unpacked, "..", "nicovault-extension.zip"), archive);
});

export const extensionFiles = (): Plugin => {
  const place = { root: "", outDir: "" };
  return {
    name: "nicovault:extension-files",
    apply: "build",
    configResolved({ build: { outDir }, root }): void {
      place.root = root;
      place.outDir = `${root}/${outDir}`;
    },
    generateBundle(): Promise<void> {
      return pipe(
        MANIFEST,
        Schema.encodeEffect(ManifestText),
        Effect.map((source) => this.emitFile({ type: "asset", fileName: "manifest.json", source })),
        Effect.asVoid,
        Effect.runPromise,
      );
    },
    closeBundle(): Promise<void> {
      return contentScript(place.root, place.outDir).pipe(
        Effect.andThen(packed(place.outDir)),
        Effect.provide(layer),
        Effect.runPromise,
      );
    },
  };
};
