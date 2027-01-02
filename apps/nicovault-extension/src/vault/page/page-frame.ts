import { AsyncResult } from "effect/reactivity";

import { showing } from "./catalog/index.ts";
import type { Showing } from "./catalog/index.ts";
import { FolderBanner } from "./folder/index.ts";
import { Overlays } from "./overlays.ts";
import { PageContent } from "./page-content.ts";
import { TopBar } from "./searching/index.ts";
import { VaultPageDef } from "./session/index.ts";
import { Sidebar } from "./sidebar.ts";

/** @stability experimental */
export const PageFrame = VaultPageDef.fragment(
  (html, sources: Pick<Showing, "model" | "snapshot">) => {
    const showed = showing(sources);
    const plays = AsyncResult.value(html.queries.plays);
    const main = html.main
      .class("main")
      .children(
        FolderBanner(html),
        TopBar(html, showed.model),
        ...PageContent(html, showed, plays),
        Overlays(html, showed),
      );
    return html.div.class("page").children(Sidebar(html, showed), main);
  },
);
