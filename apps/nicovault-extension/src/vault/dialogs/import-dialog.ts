import { Array as Arr, Option, Schema, String as Str, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";
import type { View } from "effect/ui";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { SourceList } from "#/niconico/index.ts";
import { Modal, TextButton } from "#/vault/parts/index.ts";

import { ImportLists } from "./import-lists.ts";
import { ImportMessage } from "./import-message.ts";
import { ReadMylists } from "./read-mylists.ts";

type Content = View.Content<typeof ImportMessage.Type>;

/**
 * @hime5 extension.import-dialog.import-events
 * @stability experimental
 */
export const ImportEvents = UiSchema.TaggedEnum({ Dismissed: {} });

/** @hime5 extension.import-dialog.phase */
const Phase = Schema.Literals(["choosing", "running", "finished", "stopped", "failed"]);

/** @hime5 extension.import-dialog.endings */
const ENDINGS: Readonly<Record<typeof Phase.Type, string>> = {
  choosing: "",
  running: "",
  finished: "完了",
  stopped: "中断しました",
  failed: "ニコニコから読めず、途中で止まりました",
};

/** @hime5 extension.import-dialog.none */
const NONE = 0;

/** @hime5 extension.import-dialog.one */
const ONE = 1;

/** @hime5 extension.import-dialog.watch-later */
const WATCH_LATER = "watch-later";

/** @hime5 nicovault-extension.vault.dialogs.import-dialog.import-dialog-def */
const ImportDialogDef = Html.component({
  name: "ImportDialog",
  props: Schema.Struct({ detailed: Schema.Array(Schema.String) }),
  model: Schema.Struct({
    chosen: Schema.Array(Schema.String),
    wantsDetails: Schema.Boolean,
    phase: Phase,
    taken: Schema.Int,
    details: Schema.Int,
    detailTotal: Schema.Int,
  }),
  message: ImportMessage,
  events: ImportEvents,
  queries: { mylists: { query: ReadMylists, args: () => ({}) } },
});

const keyOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    WatchLater: () => WATCH_LATER,
    Mylist: ({ id }) => `mylist-${String(id)}`,
  });

const ListChoice = ImportDialogDef.fragment(
  (
    html,
    {
      count,
      name,
      source,
    }: Readonly<{ name: string; count: string; source: typeof SourceList.Type }>,
    chosen: readonly string[],
  ) => {
    const key = keyOf(source);
    const box = html.input
      .attr("type", "checkbox")
      .checked(chosen.includes(key))
      .on("change", ImportMessage.ToggledList({ key }));
    const label = html.span.class("list-name").children(name);
    const number = html.span.class("count").children(count);
    return html.li.key(key).children(html.label.class("list-choice").children(box, label, number));
  },
);

const Choosing = ImportDialogDef.fragment(
  (
    html,
    { chosen, wantsDetails }: Readonly<{ chosen: readonly string[]; wantsDetails: boolean }>,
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
        html.ul.class("list-choices").children(
          ListChoice(
            html,
            { name: "あとで見る", count: "", source: { _tag: "WatchLater" } },
            chosen,
          ),
          ...pipe(
            value,
            Arr.map((source) =>
              ListChoice(
                html,
                { name: source.name, count: source.count.toLocaleString(), source },
                chosen,
              ),
            ),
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
}: Readonly<{
  detailTotal: number;
  details: number;
  phase: typeof Phase.Type;
  taken: number;
}>): string => {
  const counted = `${taken.toLocaleString()} 件を保存`;
  const detailed = pipe(
    Option.some(`タグと説明文 ${details.toLocaleString()} / ${detailTotal.toLocaleString()}`),
    Option.filter(() => detailTotal > NONE),
  );
  return pipe(
    [counted, ...Option.toArray(detailed), ENDINGS[phase]],
    Arr.filter(Str.isNonEmpty),
    Arr.join("・"),
  );
};

const ActionsFor = ImportDialogDef.fragment(
  (html, { chosen, phase }: Readonly<{ chosen: readonly string[]; phase: typeof Phase.Type }>) => {
    if (phase === "choosing") {
      return [
        TextButton({ html, label: "やめる", onPress: ImportMessage.Closed() }),
        TextButton({
          html,
          label: "取り込む",
          tone: "strong",
          disabled: Arr.isReadonlyArrayEmpty(chosen),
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
    chosen: [],
    wantsDetails: true,
    phase: "choosing",
    taken: 0,
    details: 0,
    detailTotal: 0,
  }),
  update: {
    ToggledList: (step, { key }) => {
      const { chosen } = step.model;
      if (chosen.includes(key)) {
        return step.evolve({ chosen: pipe(chosen, Arr.difference([key])) });
      }
      return step.evolve({ chosen: [...chosen, key] });
    },
    ToggledDetails: (step) => step.evolve({ wantsDetails: !step.model.wantsDetails }),
    Started: (step) => {
      const { chosen, wantsDetails } = step.model;
      const mylists = pipe(
        AsyncResult.value(step.queries.mylists),
        Option.getOrElse(() => []),
      );
      const sources = pipe(
        [SourceList.cases.WatchLater.make({}), ...mylists],
        Arr.filter((source) => chosen.includes(keyOf(source))),
      );
      const { detailed } = step.props;
      return step
        .evolve({ phase: "running" })
        .run(ImportLists.make({ sources, wantsDetails, detailed }));
    },
    Took: (step, { count }) => step.evolve({ taken: step.model.taken + count }),
    FoundDetails: (step, { total }) => step.evolve({ detailTotal: total }),
    Detailed: (step) => step.evolve({ details: (done) => done + ONE }),
    Finished: (step) => step.evolve({ phase: "finished" }),
    Failed: (step) => step.evolve({ phase: "failed" }),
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
      Option.getOrElse((): readonly Content[] => [status]),
    );
    return Modal({
      html,
      title: "マイリストを取り込む",
      onClose: ImportMessage.Closed(),
      children: [...body, html.div.class("modal-actions").children(ActionsFor(html, model))],
    });
  },
});
