import { lacksDetails } from "@nicovault/sorting";
import { Array as Arr, Function as Fn, pipe } from "effect";

import type { Snapshot } from "#/vault/catalog/index.ts";
import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";

import { Progressing } from "./import-panel.ts";

/** @hime5 extension.show-progress.backlog-of */
const backlogOf = Fn.memoize((videos: Snapshot["videos"]) => ({
  count: pipe(videos, Arr.countBy(lacksDetails)),
}));

/** @stability experimental */
export const ImportPanel = VaultPageDef.fragment((html, { videos }: Snapshot) =>
  Progressing(html, {
    props: { lacking: backlogOf(videos).count },
    onEmit: { Failed: ({ text }) => PageMessage.FailedWork({ text }) },
  }),
);
