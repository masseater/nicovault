import { Mount } from "effect/ui";
import { HtmlMount } from "effect/ui/html";

import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

/** @stability experimental */
export const WidthProbe = (html: PageHtml): Content =>
  html.div
    .class("grid-measure")
    .onMount(HtmlMount.Size().pipe(Mount.map(({ width }) => PageMessage.Measured({ width }))));
