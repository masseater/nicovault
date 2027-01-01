import { browserTest } from "@r_masseater/msch/browser-test";
import { lockedCache } from "@r_masseater/msch/locked-inputs";
import { lapse } from "@r_masseater/workers-otel/lapse";
import { defineConfig, mergeConfig } from "vite-plus";

import { extensionFiles } from "./src/packaging/index.ts";

export default defineConfig({
  run: {
    tasks: {
      build: { command: "vp build", cache: lockedCache() },
      test: { command: "vp test run", cache: lockedCache() },
    },
  },
  plugins: [lapse(), extensionFiles()],
  optimizeDeps: { include: ["effect/ui", "effect/ui/html", "effect/http"] },
  build: {
    outDir: "dist/unpacked",
    target: "chrome140",
    rolldownOptions: {
      input: { vault: "vault.html", background: "src/background/service-worker.ts" },
      output: { entryFileNames: "[name].js" },
    },
  },
  test: {
    projects: [
      mergeConfig(browserTest({ width: 1280, height: 800 }), {
        extends: true,
        test: { name: "parts", include: ["src/**/*.test.ts"], exclude: ["src/e2e/**"] },
      }),
      {
        extends: true,
        test: {
          name: "extension-in-chrome",
          include: ["src/e2e/*.test.ts"],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
