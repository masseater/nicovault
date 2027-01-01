import { Array as Arr, Effect, Option, pipe } from "effect";

import { callChrome } from "#/chrome/index.ts";

/** @hime5 extension.open-vault.vault-page */
const VAULT_PAGE = "vault.html";

const shown = Effect.fn(function* shown(tab: chrome.tabs.Tab) {
  const tabId = yield* Effect.fromNullishOr(tab.id);
  yield* callChrome(() => chrome.tabs.update(tabId, { active: true }));
  yield* callChrome(() => chrome.windows.update(tab.windowId, { focused: true }));
});

export const openVault = Effect.fn(function* openVault() {
  const url = chrome.runtime.getURL(VAULT_PAGE);
  const tabs = yield* callChrome(() => chrome.tabs.query({ url: `${url}*` }));
  yield* pipe(
    Arr.head(tabs),
    Option.match({
      onNone: () => callChrome(() => chrome.tabs.create({ url })).pipe(Effect.asVoid),
      onSome: shown,
    }),
  );
});
