/** @hime5 extension.manifest.manifest */
export const MANIFEST = {
  manifest_version: 3,
  name: "NicoVault",
  version: "0.4.0",
  description:
    "ニコニコ動画のマイリストボタンを1クリックの保存に置き換え、保存した動画を手動のリストと自動の条件、明示許可時のみ動くJev/Clef判定で整理する拡張機能",
  icons: { "16": "icons/16.png", "48": "icons/48.png", "128": "icons/128.png" },
  permissions: ["storage", "unlimitedStorage", "alarms"],
  host_permissions: ["https://www.nicovideo.jp/*", "https://nvapi.nicovideo.jp/*"],
  optional_host_permissions: ["https://api.cloudflare.com/*", "https://api.typesafe.ai/*"],
  action: {
    default_title: "NicoVault 専用画面を開く",
    default_icon: { "16": "icons/16.png", "48": "icons/48.png" },
  },
  background: { service_worker: "background.js", type: "module" },
  content_scripts: [
    {
      matches: ["https://www.nicovideo.jp/*"],
      js: ["content-niconico.js"],
      run_at: "document_idle",
    },
  ],
  content_security_policy: {
    extension_pages:
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://*.nimg.jp; connect-src 'self' https://www.nicovideo.jp https://nvapi.nicovideo.jp https://api.cloudflare.com https://api.typesafe.ai; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  },
};
