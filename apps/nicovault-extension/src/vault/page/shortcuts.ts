import { PageMessage } from "#/vault/session/index.ts";

/** @hime5 extension.shortcuts.shortcuts */
export const SHORTCUTS = [
  { key: "/", message: PageMessage.FocusedSearch() },
  { key: "a", mod: true, message: PageMessage.SelectedAll() },
  { key: "Escape", message: PageMessage.ClearedSelection(), whileTyping: true },
  { key: "v", message: PageMessage.AddedSelection() },
  { key: "Delete", message: PageMessage.RemovedSelection() },
  { key: "Backspace", message: PageMessage.RemovedSelection() },
  { key: "z", mod: true, message: PageMessage.ClickedUndo() },
] as const;
