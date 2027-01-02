import type { VaultSnapshot, ViewDefinition } from "@nicovault/schema";
import { allVideos } from "@nicovault/sorting";
import { Function as Fn } from "effect";

import { withoutBlanks } from "#/vault/conditions/index.ts";

export type Snapshot = typeof VaultSnapshot.Type;

export type View = typeof ViewDefinition.Type;

/** @hime5 extension.views.all-videos */
export const ALL_VIDEOS: View = allVideos();

/** @hime5 extension.views.evaluable */
export const storable: (view: View) => View = Fn.memoize((view: View) => ({
  ...view,
  deterministic: withoutBlanks(view.deterministic),
}));
