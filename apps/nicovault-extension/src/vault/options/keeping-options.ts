import type { Option } from "effect";

import type { FolderState } from "#/synced-folder/index.ts";

import { BackupOption } from "./backup-option.ts";
import { FolderOption } from "./folder-option.ts";
import type { OptionsContent, OptionsHtml } from "./options-message.ts";

/** @stability experimental */
export const KeepingOptions = (
  html: OptionsHtml,
  folder: Option.Option<typeof FolderState.Type>,
): readonly OptionsContent[] => [FolderOption(html, folder), BackupOption(html)];
