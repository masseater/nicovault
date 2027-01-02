import { Icon, IconButton } from "#/vault/page/controls/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { PageHtml, PageModel } from "#/vault/page/session/index.ts";

import { SearchRef } from "./search-ref.ts";

/** @stability experimental */
export const TopBar = (
  html: PageHtml,
  { search }: typeof PageModel.Type,
): ReturnType<PageHtml["div"]["attr"]> => {
  const field = html.input
    .ref(SearchRef)
    .attrs({
      type: "text",
      role: "searchbox",
      "aria-label": "動画を探す",
      placeholder: "題名・タグ・投稿者で探す",
      spellcheck: "false",
      autocomplete: "off",
    })
    .value(search)
    .on("input", ({ value }) => PageMessage.Searched({ text: value }));
  const clear = IconButton({
    html,
    icon: "close",
    label: "検索を消す",
    onPress: PageMessage.Searched({ text: "" }),
  });
  const label = html.label.class("search-field").children(Icon(html, "search"), field);
  const box = html.div
    .class("search")
    .attr("role", "search")
    .children(label, search === "" && html.kbd("/"), search !== "" && clear);
  return html.div.class("top-bar").children(box);
};
