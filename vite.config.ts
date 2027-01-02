import { defineConfig } from "@r_masseater/msch";
import { lapse, withOtelEnv } from "@r_masseater/workers-otel/lapse";

export default defineConfig(
  withOtelEnv({
    presets: { "usage-report": { endpoint: "https://telemetry.masseater.dev" } },
    run: { cache: { remote: { url: "https://task-cache.masseater.dev/projects" } } },
    plugins: [lapse()],
    skills: {
      "artouc/stop-describe-ui": {
        commit: "251a859f6e40645030e1ae69fa4b501c851eac9c",
        root: "skills",
        skills: ["stop-describing-ui"],
      },
    },
  }),
);
