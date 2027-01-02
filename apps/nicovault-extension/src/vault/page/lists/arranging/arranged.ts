import { MATCHED, ViewSortKey } from "@nicovault/schema";
import { Array as Arr, Option, String as Str, Struct, pipe } from "effect";

import { ALL_VIDEOS, listIn } from "#/vault/page/catalog/index.ts";
import type { Showing, View } from "#/vault/page/catalog/index.ts";
import { ChangeVault } from "#/vault/page/lists/change-vault.ts";
import { savable, withUnsaved } from "#/vault/page/lists/drafts/index.ts";
import { amountText } from "#/vault/page/lists/placing.ts";

import { movedTo } from "./arranging.ts";

type Change = ReturnType<typeof ChangeVault.make>;

/** @hime5 extension.arranged.first-order */
const FIRST_ORDER = 1;

export const canArrange = ({ model, view }: Showing): boolean =>
  view.viewId !== ALL_VIDEOS.viewId && model.tab === MATCHED && Str.isEmpty(model.search);

export const shownIds = ({ result }: Showing): readonly string[] =>
  pipe(
    result.matched,
    Arr.map(({ video }) => video.videoId),
  );

export const listIds = ({ lists }: Showing): readonly string[] =>
  pipe(
    lists,
    Arr.map(({ viewId }) => viewId),
  );

const inOrder = (lists: readonly View[], viewIds: readonly string[]): readonly View[] =>
  pipe(
    viewIds,
    Arr.flatMap((viewId, place) =>
      pipe(
        lists,
        Arr.filter((view) => view.viewId === viewId),
        Arr.map(Struct.assign({ order: place + FIRST_ORDER })),
      ),
    ),
  );

/** @stability experimental */
export const arrangedLists = (
  showed: Showing,
  { target, viewId }: Readonly<{ viewId: string; target: string }>,
): Option.Option<Change> =>
  pipe(
    movedTo(listIds(showed), { moving: [viewId], target }),
    Option.map((viewIds) =>
      ChangeVault.make({
        change: {
          _tag: "SaveViews",
          views: withUnsaved(showed.model, inOrder(showed.lists, viewIds)),
          text: `「${listIn(showed, viewId).view.name}」を移動しました`,
        },
      }),
    ),
  );

/** @stability experimental */
export const arrangedVideos = (
  { view }: Showing,
  moving: readonly string[],
  arrangement: readonly string[],
): Option.Option<Change> =>
  pipe(
    savable({ ...view, sortKey: ViewSortKey.enums.arranged, arrangement }),
    Option.map((arranged) =>
      ChangeVault.make({
        change: {
          _tag: "SaveViews",
          views: [arranged],
          text: `${amountText(moving)}を移動しました`,
        },
      }),
    ),
  );
