import { Array as Arr, Option, pipe } from "effect";

import { evaluated, isPutIn } from "#/vault/data/index.ts";
import type { View } from "#/vault/data/index.ts";
import { Modal, TextButton } from "#/vault/parts/index.ts";
import type { Adding, Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { PageMessage, blankView, evaluable, sortedViews } from "#/vault/state/index.ts";

type Chosen = typeof Adding.Type;

const ViewChoice = (
  html: PageHtml,
  { snapshot, videoId }: Pick<Showing, "snapshot"> & Pick<Chosen, "videoId">,
  view: View,
): ReturnType<PageHtml["li"]["attr"]> => {
  const { name, viewId } = view;
  const isByHand = isPutIn(snapshot, viewId, videoId);
  const isInside = pipe(
    evaluated(snapshot, evaluable(view)).matched,
    Arr.some(({ video }) => video.videoId === videoId),
  );
  const decision = pipe(
    Option.some("none" as const),
    Option.filter(() => isByHand),
    Option.getOrElse(() => "pin" as const),
  );
  const box = html.input
    .attr("type", "checkbox")
    .checked(isByHand)
    .on("change", PageMessage.ToggledOverride({ viewId, videoId, decision }));
  return html.li
    .key(viewId)
    .children(
      html.label
        .class("list-choice")
        .children(
          box,
          html.span.class("list-name").children(name),
          isInside && !isByHand && html.span.class("count").children("自動で入っています"),
        ),
    );
};

/** @stability experimental */
export const AddToView = (html: PageHtml, { model, snapshot }: Showing): readonly Content[] =>
  pipe(
    model.adding,
    Option.map(({ title, videoId }) => {
      const choices = pipe(
        sortedViews(snapshot),
        Arr.map((view) => ViewChoice(html, { snapshot, videoId }, view)),
      );
      const create = PageMessage.RequestedView({
        view: blankView(snapshot),
        videoIds: [videoId],
      });
      const actions = html.div.class("modal-actions").children(
        TextButton({ html, label: "新しいビューに追加", onPress: create }),
        TextButton({
          html,
          label: "閉じる",
          tone: "strong",
          onPress: PageMessage.ClosedAdding(),
        }),
      );
      return Modal({
        html,
        title: "ビューに追加",
        onClose: PageMessage.ClosedAdding(),
        children: [
          html.p.class("confirm-text").children(title),
          html.ul.class("list-choices").children(choices),
          actions,
        ],
      });
    }),
    Option.toArray,
  );
