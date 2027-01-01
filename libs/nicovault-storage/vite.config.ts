import { browserTest } from "@r_masseater/msch/browser-test";
import { lapse } from "@r_masseater/workers-otel/lapse";
import { defineConfig, mergeConfig } from "vite-plus";

export default defineConfig(
  mergeConfig(browserTest({ width: 1280, height: 800 }), {
    plugins: [lapse()],
    test: { include: ["src/**/*.test.ts"] },
  }),
);
