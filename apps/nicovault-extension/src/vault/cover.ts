import { Array as Arr, String as Str, pipe } from "effect";

import type { ViewEntry } from "#/vault/catalog/index.ts";
import { Icon } from "#/vault/controls/index.ts";
import type { PageHtml } from "#/vault/session/index.ts";

/** @hime5 extension.cover.mosaic */
const MOSAIC = 4;

/** @hime5 extension.cover.single */
const SINGLE = 1;

/** @hime5 extension.cover.looked-at */
const LOOKED_AT = 24;

const picturesOf = (entries: readonly ViewEntry[]): readonly string[] =>
  pipe(
    entries,
    Arr.take(LOOKED_AT),
    Arr.filter(({ video }) => !video.isDeletedOnRemote),
    Arr.map(({ video }) => video.thumbnailUrl),
    Arr.filter(Str.startsWith("https://")),
  );

const countFor = ({ length }: readonly string[], isSmall: boolean): number => {
  if (isSmall || length < MOSAIC) {
    return SINGLE;
  }
  return MOSAIC;
};

/** @stability experimental */
export const Cover = (
  html: PageHtml,
  entries: readonly ViewEntry[],
  isSmall: boolean,
): ReturnType<PageHtml["span"]["attr"]> => {
  const pictures = picturesOf(entries);
  const shown = pipe(
    pictures,
    Arr.take(countFor(pictures, isSmall)),
    Arr.map((src) =>
      html.img.key(src).attrs({
        src,
        alt: "",
        loading: "lazy",
        decoding: "async",
        referrerpolicy: "no-referrer",
      }),
    ),
  );
  return html.span
    .class("cover", shown.length === MOSAIC && "cover-mosaic")
    .attr("aria-hidden", "true")
    .children(Arr.isReadonlyArrayEmpty(shown) && Icon(html, "videos"), ...shown);
};
