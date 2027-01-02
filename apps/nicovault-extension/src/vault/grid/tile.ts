import { EXCLUDED } from "@nicovault/schema";
import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, String as Str, pipe } from "effect";

import { ALL_VIDEOS, evaluable, isManual } from "#/vault/catalog/index.ts";
import type { ViewEntry } from "#/vault/catalog/index.ts";
import { IconButton } from "#/vault/controls/index.ts";
import { DRAGGED, takenOut } from "#/vault/lists/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";
import { DAY_FORMAT, clockText, percent } from "#/vault/shown-values.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.tile.tile-source */
type TileSource = Readonly<{
  showed: Showing;
  entry: ViewEntry;
  isPending: boolean;
  isSelected: boolean;
  playsOn: boolean;
}>;

/** @hime5 extension.tile.score-digits */
const SCORE_DIGITS = 1;

const Thumbnail = (html: PageHtml, { video }: ViewEntry, href: string): Content => {
  const picture = html.img.attrs({
    src: video.thumbnailUrl,
    alt: "",
    loading: "lazy",
    decoding: "async",
    referrerpolicy: "no-referrer",
  });
  const isShown = pipe(video.thumbnailUrl, Str.startsWith("https://"));
  return html.a
    .class("thumbnail")
    .attrs({ href, target: "_blank", rel: "noreferrer", tabindex: "-1", "aria-hidden": "true" })
    .children(
      html.span.class("thumbnail-missing").children("画像なし"),
      isShown && picture,
      video.isDeletedOnRemote && html.span.class("thumbnail-gone").children("削除・非公開"),
      html.span.class("duration").children(clockText(video.durationSec)),
    );
};

const Check = (html: PageHtml, { entry, isSelected }: TileSource): Content => {
  const { title, videoId } = entry.video;
  return html.label.class("tile-check").children(
    html.input
      .attrs({ type: "checkbox", "aria-label": `${title} を選択` })
      .checked(isSelected)
      .on("click", ({ shift }) => PageMessage.ToggledVideo({ videoId, isRange: shift })),
  );
};

const answerText = (
  { label }: typeof PredicateSpec.Type,
  { answer }: ViewEntry["answers"][number],
): string => {
  if (answer.type === "noul") {
    return `${label} ${percent(answer.noul)}`;
  }
  if (answer.type === "choice") {
    return `${label} ${answer.choice} ${percent(answer.confidence)}`;
  }
  return `${label} ${answer.score.toFixed(SCORE_DIGITS)} ${percent(answer.confidence)}`;
};

const Answers = (html: PageHtml, { entry, isPending, showed }: TileSource): Box => {
  const texts = pipe(
    entry.answers,
    Arr.flatMap((found) =>
      pipe(
        showed.snapshot.predicates,
        Arr.filter(({ predicateHash }) => predicateHash === found.predicateHash),
        Arr.map((spec) => answerText(spec, found)),
      ),
    ),
  );
  return html.div.class("answers").children(
    isPending && html.span.class("answer answer-pending").children("まだ見ていない"),
    ...pipe(
      texts,
      Arr.map((text) => html.span.class("answer").key(text).attr("title", text).children(text)),
    ),
  );
};

const OutButtons = (html: PageHtml, { entry, showed }: TileSource): readonly Content[] => {
  const { model, view } = showed;
  if (view.viewId === ALL_VIDEOS.viewId) {
    return [];
  }
  const onPress = takenOut(showed, [entry.video.videoId]);
  if (model.tab === EXCLUDED) {
    return [IconButton({ html, icon: "undo", label: "このリストに戻す", onPress })];
  }
  return [IconButton({ html, icon: "remove", label: "このリストから外す", onPress })];
};

const Buttons = (html: PageHtml, source: TileSource): Box => {
  const { videoId } = source.entry.video;
  const videoIds = [videoId];
  return html.div.class("tile-buttons").children(
    source.playsOn &&
      IconButton({
        html,
        icon: "play",
        label: "ここから続けて再生",
        onPress: PageMessage.PlayedFrom({ videoId }),
      }),
    IconButton({
      html,
      icon: "addToView",
      label: "リストに追加",
      onPress: PageMessage.OpenedAdding({ videoIds }),
    }),
    ...OutButtons(html, source),
    IconButton({
      html,
      icon: "trash",
      label: "NicoVault から削除",
      onPress: PageMessage.PurgedVideos({ videoIds }),
    }),
  );
};

const draggedWith = ({ entry, isSelected, showed }: TileSource): string => {
  if (isSelected) {
    return pipe(showed.model.selected, Arr.join(" "));
  }
  return entry.video.videoId;
};

const mixesIn = ({ model, view }: Showing): boolean =>
  model.showsRules && !isManual(evaluable(view));

const Owner = (html: PageHtml, { entry, showed }: TileSource): Content => {
  const { ownerName } = entry.video;
  const isMarked = entry.pinned && mixesIn(showed);
  const made = `${ownerName ?? "投稿者不明"}・${DAY_FORMAT.format(entry.registeredAt)}`;
  return html.p
    .class("tile-owner")
    .children(isMarked && html.span.class("by-hand").children("手で追加"), made);
};

const asksHere = ({ model, view }: Showing): boolean =>
  model.showsRules && Arr.isReadonlyArrayNonEmpty(view.semantic);

/** @stability experimental */
export const Tile = (
  html: PageHtml,
  source: TileSource,
): ReturnType<PageHtml["article"]["attr"]> => {
  const { entry, showed } = source;
  const { video } = entry;
  const href = `https://www.nicovideo.jp/watch/${video.videoId}`;
  return html.article
    .class("tile", source.isSelected && "tile-selected")
    .key(video.videoId)
    .attr("aria-label", video.title)
    .draggable({ [DRAGGED]: draggedWith(source) }, { effectAllowed: "copy" })
    .children(
      html.div
        .class("tile-picture")
        .children(Thumbnail(html, entry, href), Check(html, source), Buttons(html, source)),
      html.a
        .class("tile-title")
        .attrs({ href, target: "_blank", rel: "noreferrer", title: video.title })
        .children(video.title),
      Owner(html, source),
      asksHere(showed) && Answers(html, source),
    );
};
