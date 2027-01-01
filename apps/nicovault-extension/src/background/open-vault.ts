import { Array as Arr, Effect, Option } from "effect";

import { callChrome } from "#/chrome/index.ts";

/** @hime5 extension.open-vault.vault-page */
const VAULT_PAGE = "vault.html";

/** @hime5 extension.open-vault.import-address */
const IMPORT_ADDRESS = `${VAULT_PAGE}#import`;

const shown = Effect.fn(function* shown(tab: chrome.tabs.Tab) {
  const tabId = yield* Effect.fromNullishOr(tab.id);
  yield* callChrome(() => chrome.tabs.update(tabId, { active: true }));
  yield* callChrome(() => chrome.windows.update(tab.windowId, { focused: true }));
  return tabId;
});

const vaultTab = Effect.fn(function* vaultTab() {
  const address = chrome.runtime.getURL(VAULT_PAGE);
  const tabs = yield* callChrome(() => chrome.tabs.query({ url: `${address}*` }));
  return Arr.head(tabs);
});

const created = (page: string): ReturnType<typeof callChrome<chrome.tabs.Tab>> =>
  callChrome(() => chrome.tabs.create({ url: chrome.runtime.getURL(page) }));

export const openVault = Effect.fn(function* openVault() {
  const tab = yield* vaultTab();
  if (Option.isSome(tab)) {
    yield* shown(tab.value);
    return;
  }
  yield* created(VAULT_PAGE);
});

export const openImport = Effect.fn(function* openImport() {
  const tab = yield* vaultTab();
  if (Option.isSome(tab)) {
    const tabId = yield* shown(tab.value);
    const url = chrome.runtime.getURL(IMPORT_ADDRESS);
    yield* callChrome(() => chrome.tabs.update(tabId, { url }));
    return;
  }
  yield* created(IMPORT_ADDRESS);
});
