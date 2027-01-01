import { describe, expect, it } from "vite-plus/test";

import { MANIFEST } from "./manifest.ts";

describe("MANIFEST", () => {
  it("reaches only niconico until the user allows a model provider", () => {
    expect(MANIFEST.host_permissions).toStrictEqual([
      "https://www.nicovideo.jp/*",
      "https://nvapi.nicovideo.jp/*",
    ]);
    expect(MANIFEST.optional_host_permissions).toStrictEqual([
      "https://api.cloudflare.com/*",
      "https://api.typesafe.ai/*",
    ]);
    expect(MANIFEST.permissions).toStrictEqual(["storage", "unlimitedStorage", "alarms"]);
  });
});
