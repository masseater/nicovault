import { Array as Arr, Option, String as Str, pipe } from "effect";

import { evaluable, evaluated, sortedViews, untitledView } from "#/vault/catalog/index.ts";
import type { View } from "#/vault/catalog/index.ts";
import { Modal, TextButton } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Adding, Content, PageHtml } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

import { letGo, putIn } from "./placing.ts";
import { putInCount } from "./put-in-count.ts";

type Chosen = typeof Adding.Type;

/** @hime5 extension.add-to-view.one */
const ONE = 1;

/** @hime5 extension.add-to-view.none */
const NONE = 0;

/** @hime5 nicovault-extension.vault.page.add-to-view.source */
type Source = Readonly<{ snapshot: Showing["snapshot"]; adding: Chosen }>;

const isInside = ({ adding, snapshot }: Source, view: View): boolean => {
  const { matched } = evaluated(snapshot, evaluable(view));
  const videoIds = pipe(
    matched,
    Arr.map(({ video }) => video.videoId),
  );
  const inside = new Set(videoIds);
  return pipe(
    adding.videoIds,
    Arr.every((videoId) => inside.has(videoId)),
  );
};

const partText = (count: number, length: number): string => {
  if (count === length) {
    return "";
  }
  return `${count.toLocaleString()} / ${length.toLocaleString()} 本`;
};

const noteFor = (source: Source, view: View, count: number): string => {
  if (count > NONE) {
    return partText(count, source.adding.videoIds.length);
  }
  if (isInside(source, view)) {
    return "自動で入っています";
  }
  return "";
};

const ViewChoice = (
  html: PageHtml,
  source: Source,
  view: View,
): ReturnType<PageHtml["li"]["attr"]> => {
  const { name, viewId } = view;
  const { videoIds } = source.adding;
  const count = putInCount(source.snapshot, viewId, videoIds);
  const isWhole = count === videoIds.length;
  const pressed = pipe(
    Option.some(letGo(view, videoIds)),
    Option.filter(() => isWhole),
    Option.getOrElse(() => putIn(view, videoIds)),
  );
  const box = html.input.attr("type", "checkbox").checked(isWhole).on("change", pressed);
  const label = html.span.class("list-name").children(name);
  const note = html.span.class("count").children(noteFor(source, view, count));
  return html.li.key(viewId).children(html.label.class("list-choice").children(box, label, note));
};

const isCalled =
  (name: string) =>
  (view: View): boolean =>
    Str.toLowerCase(view.name) === Str.toLowerCase(name);

const isLike =
  (name: string) =>
  (view: View): boolean =>
    pipe(Str.toLowerCase(view.name), Str.includes(Str.toLowerCase(name)));

const headingFor = ({ adding, snapshot }: Source): string => {
  if (adding.videoIds.length > ONE) {
    return `${adding.videoIds.length.toLocaleString()} 本の動画`;
  }
  return pipe(
    snapshot.videos,
    Arr.findFirst(({ videoId }) => adding.videoIds.includes(videoId)),
    Option.match({ onNone: () => "", onSome: ({ title }) => title }),
  );
};

const Choices = (html: PageHtml, source: Source): Content => {
  const { adding, snapshot } = source;
  const name = Str.trim(adding.text);
  const views = sortedViews(snapshot);
  const shown = pipe(views, Arr.filter(isLike(name)));
  const choices = pipe(
    shown,
    Arr.map((view) => ViewChoice(html, source, view)),
  );
  const isNew = Str.isNonEmpty(name) && !pipe(views, Arr.some(isCalled(name)));
  const create = PageMessage.RequestedView({
    view: { ...untitledView(snapshot), name },
    videoIds: adding.videoIds,
    opens: false,
  });
  return html.div
    .class("adding")
    .children(
      html.ul.class("list-choices").children(choices),
      isNew &&
        html.button
          .class("adder adding-new")
          .attr("type", "button")
          .on("click", create)
          .children(`「${name}」を作って追加`),
    );
};

const submitted = ({ adding, snapshot }: Source): typeof PageMessage.Type => {
  const name = Str.trim(adding.text);
  if (Str.isEmpty(name)) {
    return PageMessage.ClosedAdding();
  }
  const { videoIds } = adding;
  const views = sortedViews(snapshot);
  return pipe(
    views,
    Arr.findFirst(isCalled(name)),
    Option.orElse(() => pipe(views, Arr.findFirst(isLike(name)))),
    Option.match({
      onNone: () =>
        PageMessage.RequestedView({
          view: { ...untitledView(snapshot), name },
          videoIds,
          opens: false,
        }),
      onSome: (view) => putIn(view, videoIds),
    }),
  );
};

/** @stability experimental */
export const AddToView = (html: PageHtml, { model, snapshot }: Showing): readonly Content[] =>
  pipe(
    model.adding,
    Option.map((adding) => {
      const source = { adding, snapshot };
      const field = html.input
        .class("field")
        .attrs({
          type: "text",
          autofocus: "",
          maxlength: "80",
          "aria-label": "リストを探す、新しい名前を付ける",
          placeholder: "リストを探す、新しい名前を付ける",
        })
        .value(adding.text)
        .on("input", ({ value }) => PageMessage.NamedAdding({ text: value }));
      const done = TextButton({
        html,
        label: "完了",
        tone: "strong",
        onPress: PageMessage.ClosedAdding(),
      });
      return Modal({
        html,
        title: "リストに追加",
        onClose: PageMessage.ClosedAdding(),
        children: [
          html.p.class("confirm-text").children(headingFor(source)),
          html.form.class("adding-form").on("submit", submitted(source)).children(field),
          Choices(html, source),
          html.div.class("modal-actions").children(done),
        ],
      });
    }),
    Option.toArray,
  );
