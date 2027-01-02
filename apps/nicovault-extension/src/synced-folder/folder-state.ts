import { storedValue } from "@nicovault/storage/extension-area";
import { Schema } from "effect";

/** @hime5 extension.folder-state.trouble */
export const Trouble = Schema.Enum({
  lapsed: "lapsed",
  missing: "missing",
  foreign: "foreign",
  unwritable: "unwritable",
});

/** @hime5 extension.folder-state.folder-state */
export const FolderState = Schema.Struct({
  name: Schema.String,
  syncedAt: Schema.Int,
  trouble: Schema.OptionFromNullOr(Trouble),
});

/** @hime5 extension.folder-state.stored-state */
export const storedState = storedValue("syncedFolder", FolderState);
