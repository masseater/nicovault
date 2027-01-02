import { Option, pipe } from "effect";

import type { Trouble, FolderState } from "#/synced-folder/index.ts";

type State = typeof FolderState.Type;

/** @hime5 extension.folder-text.time-format */
const TIME_FORMAT = new Intl.DateTimeFormat("ja-JP", { dateStyle: "short", timeStyle: "short" });

/** @hime5 extension.folder-text.troubles */
const TROUBLES: Readonly<Record<typeof Trouble.Type, string>> = {
  lapsed: "フォルダを開く許可が切れています",
  missing: "フォルダが見つかりません",
  foreign: "フォルダの nicovault.json を読めません",
  unwritable: "フォルダに書き込めません",
};

export const folderText = ({ name, syncedAt, trouble }: State): string =>
  pipe(
    trouble,
    Option.match({
      onNone: () => `「${name}」 ${TIME_FORMAT.format(syncedAt)}`,
      onSome: (reason) => TROUBLES[reason],
    }),
  );
