import { EXCLUDED } from "@nicovault/schema";
import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, Option, Predicate, String as Str, pipe } from "effect";

import { addRow, clockText, DAY_FORMAT, rooted } from "#/vault/conditions/index.ts";
import { isManual } from "#/vault/data/index.ts";
import type { ViewEntry } from "#/vault/data/index.ts";
import { IconButton } from "#/vault/parts/index.ts";
import { percent } from "#/vault/semantic/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { ALL_VIDEOS, PageMessage, evaluable } from "#/vault/state/index.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.tile.tile-source */
type TileSource = Readonly<{ showed: Showing; entry: ViewEntry; isPending: boolean }>;

/** @hime5 extension.tile.score-digits */
const SCORE_DIGITS = 1;

/** @hime5 extension.tile.top */
const TOP: readonly number[] = [];

const Thumbnail = (html: PageHtml, { video }: ViewEntry): Box => {
  const picture = html.img.attrs({
    src: video.thumbnailUrl,
    alt: "",
    loading: "lazy",
    decoding: "async",
    referrerpolicy: "no-referrer",
  });
  const isShown = pipe(video.thumbnailUrl, Str.startsWith("https://"));
  return html.div
    .class("thumbnail")
    .children(
      html.span.class("thumbnail-missing").children("画像なし"),
      isShown && picture,
      video.isDeletedOnRemote && html.span.class("thumbnail-gone").children("削除・非公開"),
      html.span.class("duration").children(clockText(video.durationSec)),
    );
};

const withTag = ({ view }: Showing, tag: string): typeof PageMessage.Type => {
  const root = rooted(view.deterministic);
  const isListed = pipe(
    root.items,
    Arr.some((item) => Predicate.isTagged(item, "Tag") && item.value === tag),
  );
  if (isListed) {
    return PageMessage.EditedView({ view });
  }
  const added = addRow(root, TOP, {
    _tag: "Tag",
    mode: "exact",
    value: tag,
    lockedOnly: false,
  });
  return PageMessage.EditedView({ view: { ...view, deterministic: added } });
};

const Tags = (html: PageHtml, { entry, showed }: TileSource): Box =>
  html.div.class("tags").children(
    pipe(
      entry.video.tags,
      Arr.map(({ name }) =>
        html.button
          .class("tag")
          .key(name)
          .attrs({ type: "button", title: `${name} で絞り込む` })
          .on("click", withTag(showed, name))
          .children(name),
      ),
    ),
  );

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
    isPending && html.span.class("answer answer-pending").children("未判定"),
    ...pipe(
      texts,
      Arr.map((text) => html.span.class("answer").key(text).attr("title", text).children(text)),
    ),
  );
};

const takeOut = ({ entry, showed }: TileSource): typeof PageMessage.Type => {
  const { view } = showed;
  const next = pipe(
    Option.some("none" as const),
    Option.filter(() => isManual(evaluable(view))),
    Option.getOrElse(() => "exclude" as const),
  );
  return PageMessage.ToggledOverride({
    viewId: view.viewId,
    videoId: entry.video.videoId,
    decision: next,
  });
};

const OutButtons = (html: PageHtml, source: TileSource): readonly Content[] => {
  const { entry, showed } = source;
  const { model, view } = showed;
  if (view.viewId === ALL_VIDEOS.viewId) {
    return [];
  }
  if (model.tab === EXCLUDED) {
    const { viewId } = view;
    const { videoId } = entry.video;
    const putBack = PageMessage.ToggledOverride({ viewId, videoId, decision: "none" });
    return [IconButton({ html, icon: "undo", label: "このビューに戻す", onPress: putBack })];
  }
  return [
    IconButton({ html, icon: "remove", label: "このビューから外す", onPress: takeOut(source) }),
  ];
};

const Buttons = (html: PageHtml, source: TileSource): Box => {
  const { title, videoId } = source.entry.video;
  return html.div.class("tile-buttons").children(
    IconButton({
      html,
      icon: "addToView",
      label: "ビューに追加",
      onPress: PageMessage.ChoseVideo({ video: { videoId, title } }),
    })
      .class("tile-add")
      .children(html.span("ビューに追加")),
    ...OutButtons(html, source),
    IconButton({
      html,
      icon: "trash",
      label: "NicoVault から削除",
      onPress: PageMessage.Asked({ question: { _tag: "PurgeVideo", videoId, title } }),
    }),
  );
};

/** @stability experimental */
export const Tile = (
  html: PageHtml,
  source: TileSource,
): ReturnType<PageHtml["article"]["attr"]> => {
  const { entry, showed } = source;
  const { video } = entry;
  const isByHand = entry.pinned && !isManual(evaluable(showed.view));
  const href = `https://www.nicovideo.jp/watch/${video.videoId}`;
  const added = `${video.ownerName ?? "投稿者不明"}・${DAY_FORMAT.format(entry.registeredAt)}`;
  return html.article
    .class("tile")
    .key(video.videoId)
    .attr("aria-label", video.title)
    .children(
      Thumbnail(html, entry),
      html.a
        .class("tile-title")
        .attrs({ href, target: "_blank", rel: "noreferrer", title: video.title })
        .children(video.title),
      html.p
        .class("tile-owner")
        .children(isByHand && html.span.class("by-hand").children("手動"), added),
      Tags(html, source),
      html.div.class("tile-foot").children(Answers(html, source), Buttons(html, source)),
    );
};
