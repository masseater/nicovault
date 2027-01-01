import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { Snapshot } from "#/vault/data/index.ts";
import { VaultPageDef } from "#/vault/page/page-def.ts";
import { showing } from "#/vault/state/index.ts";
import type { PageModel } from "#/vault/state/index.ts";

import { PageContent } from "./content.ts";
import { Overlays } from "./overlays.ts";
import { Sidebar } from "./sidebar.ts";
import { TopBar } from "./top-bar.ts";

/** @stability experimental */
export const PageFrame = VaultPageDef.fragment(
  (html, { model, snapshot }: Readonly<{ model: typeof PageModel.Type; snapshot: Snapshot }>) => {
    const showed = showing(model, snapshot);
    const isFollowing = pipe(AsyncResult.value(html.queries.following), Option.contains(true));
    const job = pipe(AsyncResult.value(html.queries.imported), Option.flatten);
    const status = AsyncResult.value(html.queries.status);
    const plays = AsyncResult.value(html.queries.plays);
    const overlays = Overlays(html, showed, { isFollowing, status });
    const main = html.main
      .class("main")
      .children(TopBar(html, model), ...PageContent(html, showed, plays), overlays);
    return html.div.class("page").children(Sidebar(html, { job, model, snapshot }), main);
  },
);
