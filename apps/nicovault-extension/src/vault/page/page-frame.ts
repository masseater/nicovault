import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { Snapshot } from "#/vault/catalog/index.ts";
import { TopBar } from "#/vault/searching/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";
import type { PageModel } from "#/vault/session/index.ts";
import { showing } from "#/vault/showing.ts";

import { Overlays } from "./overlays.ts";
import { PageContent } from "./page-content.ts";
import { Sidebar } from "./sidebar.ts";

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
