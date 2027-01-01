import { defineConfig } from "@r_masseater/msch";
import { lapse, withOtelEnv } from "@r_masseater/workers-otel/lapse";

export default defineConfig(
  withOtelEnv({
    msch: {
      usage: { endpoint: "https://telemetry.masseater.dev" },
      devDependencies: {
        "lapse() in every Vitest workspace exports spans through the OpenTelemetry Node SDK, an optional peer of workers-otel":
          { use: ["instrumentation"] },
      },
    },
    fallow: { production: true },
    run: { cache: { remote: { url: "https://task-cache.masseater.dev/projects" } } },
    plugins: [lapse()],
    skills: {
      "Effect-TS/skills": {
        commit: "155c50c911f9c99c294ef8a4461981c5bbe6453e",
        root: "skills",
        skills: ["effect-ts"],
      },
      "artouc/stop-describe-ui": {
        commit: "251a859f6e40645030e1ae69fa4b501c851eac9c",
        root: "skills",
        skills: ["stop-describing-ui"],
      },
    },
  }),
);
