import { Option, pipe } from "effect";

import { Modal, TextButton } from "#/vault/parts/index.ts";
import type { Content, PageHtml, PageModel } from "#/vault/state/index.ts";
import { PageMessage, Question } from "#/vault/state/index.ts";

/** @stability experimental */
export const ConfirmQuestion = (
  html: PageHtml,
  { question }: typeof PageModel.Type,
): readonly Content[] =>
  pipe(
    question,
    Option.map((asked) => {
      const { text, title } = Question.match(asked, {
        RemoveView: ({ name }) => ({ title: "ビューを削除", text: name }),
        PurgeVideo: (video) => ({ title: "NicoVault から削除", text: video.title }),
      });
      const actions = html.div.class("modal-actions").children(
        TextButton({ html, label: "やめる", onPress: PageMessage.Cancelled() }),
        TextButton({
          html,
          label: "削除",
          tone: "danger",
          onPress: PageMessage.Confirmed({ question: asked }),
        }),
      );
      return Modal({
        html,
        title,
        onClose: PageMessage.Cancelled(),
        children: [html.p.class("confirm-text").children(text), actions],
      });
    }),
    Option.toArray,
  );
