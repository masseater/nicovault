import { Array as Arr, Option, Schema, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";
import type { View } from "effect/ui";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { listFor } from "#/importing/index.ts";
import { SourceList } from "#/niconico/index.ts";
import { Modal, TextButton } from "#/vault/page/controls/index.ts";

import { ControlImport } from "./control-import.ts";
import { ImportMessage } from "./import-message.ts";
import { ReadMylists } from "./read-mylists.ts";

type Content = View.Content<typeof ImportMessage.Type>;

/**
 * @hime5 extension.import-dialog.import-events
 * @stability experimental
 */
export const ImportEvents = UiSchema.TaggedEnum({
  Dismissed: {},
  Failed: { text: Schema.String },
});

/** @hime5 extension.import-dialog.unchosen */
const UNCHOSEN = 0;

/** @hime5 nicovault-extension.vault.dialogs.import-dialog.import-dialog-def */
const ImportDialogDef = Html.component({
  name: "ImportDialog",
  model: Schema.Struct({
    skipped: Schema.Array(Schema.String),
    wantsDetails: Schema.Boolean,
  }),
  message: ImportMessage,
  events: ImportEvents,
  queries: { mylists: { query: ReadMylists, args: () => ({}) } },
});

type Lists = AsyncResult.AsyncResult<readonly (typeof SourceList.cases.Mylist.Type)[], unknown>;

const sourcesIn = (lists: Lists): readonly (typeof SourceList.Type)[] =>
  pipe(
    AsyncResult.value(lists),
    Option.match({
      onNone: () => [],
      onSome: (mylists) => [
        SourceList.cases.Likes.make({}),
        SourceList.cases.WatchLater.make({}),
        ...mylists,
      ],
    }),
  );

const chosenOf = (lists: Lists, skipped: readonly string[]): readonly (typeof SourceList.Type)[] =>
  pipe(
    sourcesIn(lists),
    Arr.filter((source) => !skipped.includes(listFor(source).viewId)),
  );

const countOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => "",
    WatchLater: () => "",
    Mylist: ({ count }) => count.toLocaleString(),
  });

const ListChoice = ImportDialogDef.fragment(
  (html, source: typeof SourceList.Type, skipped: readonly string[]) => {
    const key = listFor(source).viewId;
    const box = html.input
      .attr("type", "checkbox")
      .checked(!skipped.includes(key))
      .on("change", ImportMessage.ToggledList({ key }));
    const label = html.span.class("list-name").children(listFor(source).name);
    const number = html.span.class("count").children(countOf(source));
    return html.li.key(key).children(html.label.class("list-choice").children(box, label, number));
  },
);

const AllChoice = ImportDialogDef.fragment((html, skipped: readonly string[]) => {
  const box = html.input
    .attr("type", "checkbox")
    .checked(Arr.isReadonlyArrayEmpty(skipped))
    .on("change", ImportMessage.ToggledAll());
  const label = html.span.class("list-name").children("すべてのリスト");
  return html.label.class("list-choice list-all").children(box, label);
});

const Choosing = ImportDialogDef.fragment(
  (
    html,
    { skipped, wantsDetails }: Readonly<{ skipped: readonly string[]; wantsDetails: boolean }>,
  ) =>
    AsyncResult.match(html.queries.mylists, {
      onInitial: (): readonly Content[] => [
        html.p.class("quiet").children("マイリストを読み込み中"),
      ],
      onFailure: () => [
        html.p.attr("role", "alert").children("マイリストを読めませんでした"),
        html.a
          .class("link")
          .attrs({
            href: "https://account.nicovideo.jp/login",
            target: "_blank",
            rel: "noreferrer",
          })
          .children("ニコニコにログイン"),
      ],
      onSuccess: ({ value }) => [
        AllChoice(html, skipped),
        html.ul.class("list-choices").children(
          pipe(
            [SourceList.cases.Likes.make({}), SourceList.cases.WatchLater.make({}), ...value],
            Arr.map((source) => ListChoice(html, source, skipped)),
          ),
        ),
        html.label
          .class("check")
          .children(
            html.input
              .attr("type", "checkbox")
              .checked(wantsDetails)
              .on("change", ImportMessage.ToggledDetails()),
            "タグと説明文の全文も取得する",
          ),
      ],
    }),
);

const Actions = ImportDialogDef.fragment((html, skipped: readonly string[]) => {
  const { length } = chosenOf(html.queries.mylists, skipped);
  return html.div.class("modal-actions").children(
    TextButton({ html, label: "やめる", onPress: ImportMessage.Closed() }),
    TextButton({
      html,
      label: `${length.toLocaleString()} 個のリストを取り込む`,
      tone: "strong",
      disabled: length === UNCHOSEN || html.isRunning(ControlImport),
      onPress: ImportMessage.Started(),
    }),
  );
});

/** @stability experimental */
export const ListChooser = ImportDialogDef.make({
  init: () => ({ skipped: [], wantsDetails: true }),
  update: {
    ToggledList: (step, { key }) => {
      const { skipped } = step.model;
      if (skipped.includes(key)) {
        return step.evolve({ skipped: pipe(skipped, Arr.difference([key])) });
      }
      return step.evolve({ skipped: [...skipped, key] });
    },
    ToggledAll: (step) => {
      if (Arr.isReadonlyArrayEmpty(step.model.skipped)) {
        return step.evolve({
          skipped: pipe(
            sourcesIn(step.queries.mylists),
            Arr.map((source) => listFor(source).viewId),
          ),
        });
      }
      return step.evolve({ skipped: [] });
    },
    ToggledDetails: (step) => step.evolve({ wantsDetails: !step.model.wantsDetails }),
    Started: (step) => {
      const { skipped, wantsDetails } = step.model;
      const sources = chosenOf(step.queries.mylists, skipped);
      return step.run(
        ControlImport.make({ request: { _tag: "StartImport", sources, wantsDetails } }).pipe(
          Command.match({
            onSuccess: () => ImportMessage.Accepted(),
            onFailure: (text) => ImportMessage.Refused({ text }),
          }),
        ),
      );
    },
    Accepted: (step) => step.emit(ImportEvents.Dismissed()),
    Refused: (step, { text }) => step.emit(ImportEvents.Failed({ text }), ImportEvents.Dismissed()),
    Closed: (step) => step.emit(ImportEvents.Dismissed()),
  },
  view: (html, model) =>
    Modal({
      html,
      title: "マイリストを取り込む",
      onClose: ImportMessage.Closed(),
      children: [...Choosing(html, model), Actions(html, model.skipped)],
    }),
});
