import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { PageMessage } from "./page-message.ts";

/** @stability experimental */
export type PageHtml = Html.H<typeof PageMessage.Type>;

/** @stability experimental */
export type Content = View.Content<typeof PageMessage.Type>;
