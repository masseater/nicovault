import { Array as Arr, Option, Schema, String as Str, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";
import type { View } from "effect/ui";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { SourceList } from "#/niconico/index.ts";
import { Modal, TextButton } from "#/vault/parts/index.ts";

import { ImportLists, nameOf } from "./import-lists.ts";
import { ImportMessage } from "./import-message.ts";
import { ReadMylists } from "./read-mylists.ts";

type Content = View.Content<typeof ImportMessage.Type>;

/**
 * @hime5 extension.import-dialog.import-events
 * @stability experimental
 */
export const ImportEvents = UiSchema.TaggedEnum({ Dismissed: {} });

/** @hime5 extension.import-dialog.phase */
const Phase = Schema.Literals(["choosing", "running", "finished", "stopped"]);

/** @hime5 extension.import-dialog.endings */
const ENDINGS: Readonly<Record<typeof Phase.Type, string>> = {
  choosing: "",
  running: "",
  finished: "完了",
  stopped: "中断しました",
};

/** @hime5 extension.import-dialog.none */
const NONE = 0;

/** @hime5 extension.import-dialog.one */
const ONE = 1;

/** @hime5 extension.import-dialog.watch-later */
const WATCH_LATER = "watch-later";

/** @hime5 extension.import-dialog.likes */
const LIKES = "likes";

/** @hime5 nicovault-extension.vault.dialogs.import-dialog.import-dialog-def */
const ImportDialogDef = Html.component({
  name: "ImportDialog",
  props: Schema.Struct({ detailed: Schema.Array(Schema.String) }),
  model: Schema.Struct({
    skipped: Schema.Array(Schema.String),
    troubles: Schema.Array(Schema.String),
    wantsDetails: Schema.Boolean,
    phase: Phase,
    taken: Schema.Int,
    details: Schema.Int,
    unread: Schema.Int,
    detailTotal: Schema.Int,
  }),
  message: ImportMessage,
  events: ImportEvents,
  queries: { mylists: { query: ReadMylists, args: () => ({}) } },
});

const keyOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => LIKES,
    WatchLater: () => WATCH_LATER,
    Mylist: ({ id }) => `mylist-${String(id)}`,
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
    Arr.filter((source) => !skipped.includes(keyOf(source))),
  );

const countOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => "",
    WatchLater: () => "",
    Mylist: ({ count }) => count.toLocaleString(),
  });

const ListChoice = ImportDialogDef.fragment(
  (html, source: typeof SourceList.Type, skipped: readonly string[]) => {
    const key = keyOf(source);
    const box = html.input
      .attr("type", "checkbox")
      .checked(!skipped.includes(key))
      .on("change", ImportMessage.ToggledList({ key }));
    const label = html.span.class("list-name").children(nameOf(source));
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

const progressText = ({
  detailTotal,
  details,
  phase,
  taken,
  unread,
}: Readonly<{
  detailTotal: number;
  details: number;
  phase: typeof Phase.Type;
  taken: number;
  unread: number;
}>): string => {
  const counted = `${taken.toLocaleString()} 件を保存`;
  const detailed = pipe(
    Option.some(`タグと説明文 ${details.toLocaleString()} / ${detailTotal.toLocaleString()}`),
    Option.filter(() => detailTotal > NONE),
  );
  const failed = pipe(
    Option.some(`${unread.toLocaleString()} 件は読めず（もう一度取り込むと続きから読みます）`),
    Option.filter(() => unread > NONE),
  );
  return pipe(
    [counted, ...Option.toArray(detailed), ...Option.toArray(failed), ENDINGS[phase]],
    Arr.filter(Str.isNonEmpty),
    Arr.join("・"),
  );
};

const Troubles = ImportDialogDef.fragment((html, troubles: readonly string[]) =>
  html.ul.class("troubles").children(
    ...pipe(
      troubles,
      Arr.map((text) => html.li.key(text).children(text)),
    ),
  ),
);

const ActionsFor = ImportDialogDef.fragment(
  (
    html,
    { phase, skipped }: Readonly<{ skipped: readonly string[]; phase: typeof Phase.Type }>,
  ) => {
    if (phase === "choosing") {
      const { length } = chosenOf(html.queries.mylists, skipped);
      return [
        TextButton({ html, label: "やめる", onPress: ImportMessage.Closed() }),
        TextButton({
          html,
          label: `${length.toLocaleString()} 個のリストを取り込む`,
          tone: "strong",
          disabled: length === NONE,
          onPress: ImportMessage.Started(),
        }),
      ];
    }
    if (phase === "running") {
      return [TextButton({ html, label: "中断", onPress: ImportMessage.Stopped() })];
    }
    return [TextButton({ html, label: "閉じる", tone: "strong", onPress: ImportMessage.Closed() })];
  },
);

/** @stability experimental */
export const ImportDialog = ImportDialogDef.make({
  init: () => ({
    skipped: [],
    troubles: [],
    wantsDetails: true,
    phase: "choosing",
    taken: 0,
    details: 0,
    unread: 0,
    detailTotal: 0,
  }),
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
        return step.evolve({ skipped: pipe(sourcesIn(step.queries.mylists), Arr.map(keyOf)) });
      }
      return step.evolve({ skipped: [] });
    },
    ToggledDetails: (step) => step.evolve({ wantsDetails: !step.model.wantsDetails }),
    Started: (step) => {
      const { skipped, wantsDetails } = step.model;
      const sources = chosenOf(step.queries.mylists, skipped);
      const { detailed } = step.props;
      return step
        .evolve({ phase: "running" })
        .run(ImportLists.make({ sources, wantsDetails, detailed }));
    },
    Took: (step, { count }) => step.evolve({ taken: step.model.taken + count }),
    FoundDetails: (step, { total }) => step.evolve({ detailTotal: total }),
    Detailed: (step, { isRead }) =>
      step.evolve({
        details: (done) => done + ONE,
        unread: (failed) => failed + Number(!isRead),
      }),
    Finished: (step) => step.evolve({ phase: "finished" }),
    Troubled: (step, { text }) => step.evolve({ troubles: [...step.model.troubles, text] }),
    Stopped: (step) => step.evolve({ phase: "stopped" }).run(Command.interrupt(ImportLists)),
    Closed: (step) => step.emit(ImportEvents.Dismissed()),
  },
  view: (html, model) => {
    const status = html.p
      .class("import-progress")
      .attr("role", "status")
      .children(progressText(model));
    const body = pipe(
      Choosing(html, model),
      Option.liftPredicate(() => model.phase === "choosing"),
      Option.getOrElse((): readonly Content[] => [status, Troubles(html, model.troubles)]),
    );
    return Modal({
      html,
      title: "マイリストを取り込む",
      onClose: ImportMessage.Closed(),
      children: [...body, html.div.class("modal-actions").children(ActionsFor(html, model))],
    });
  },
});
