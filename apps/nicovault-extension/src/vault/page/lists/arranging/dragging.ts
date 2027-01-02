import { VideoId } from "@nicovault/schema";
import { Array as Arr, Option, Schema, String as Str, pipe } from "effect";

import type { Showing, View } from "#/vault/page/catalog/index.ts";
import { putIn } from "#/vault/page/lists/placing.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { PageHtml } from "#/vault/page/session/index.ts";

import { canArrange, listIds, shownIds } from "./arranged.ts";
import { sideOf } from "./arranging.ts";

/** @hime5 extension.placing.dragged */
const VIDEOS = "application/x-nicovault-videos";

/** @hime5 extension.dragging.carried-list */
const CARRIED_LIST = "application/x-nicovault-list";

/** @hime5 extension.dragging.let-go */
const LET_GO = PageMessage.Grabbed({ id: "" });

/** @hime5 extension.dragging.left */
const LEFT = PageMessage.DraggedOver({ id: "" });

type Tile = ReturnType<PageHtml["article"]["attr"]>;

type Item = ReturnType<PageHtml["li"]["attr"]>;

type Button = ReturnType<PageHtml["button"]["attr"]>;

/** @hime5 extension.dragging.carried */
type Carried = Readonly<Partial<Record<string, string>>>;

const isVideoId = Schema.is(VideoId);

const carriedVideos = (data: Carried): readonly string[] =>
  pipe(data[VIDEOS] ?? "", Str.split(" "), Arr.filter(isVideoId));

const movingWith = ({ selected }: Showing["model"], grabbed: string): readonly string[] => {
  if (selected.includes(grabbed)) {
    return [
      grabbed,
      ...pipe(
        selected,
        Arr.filter((videoId) => videoId !== grabbed),
      ),
    ];
  }
  return [grabbed];
};

/** @hime5 extension.dragging.line-classes */
const LINE_CLASSES = { before: "drop-before", after: "drop-after" } as const;

const lineClass = (ids: readonly string[], moving: readonly string[], target: string): string =>
  pipe(
    sideOf(ids, { moving, target }),
    Option.match({ onNone: () => "", onSome: (side) => LINE_CLASSES[side] }),
  );

const takesPlace = (tile: Tile, showed: Showing, videoId: string): Tile => {
  const { model } = showed;
  const moving = movingWith(model, model.grabbed);
  return tile
    .class("movable", model.dropping === videoId && lineClass(shownIds(showed), moving, videoId))
    .dropTarget({ accepts: [VIDEOS], dropEffect: "move" })
    .on("dragenter", PageMessage.DraggedOver({ id: videoId }))
    .on("dragleave", LEFT)
    .on("drop", ({ data }) =>
      PageMessage.ArrangedVideos({ videoIds: carriedVideos(data), target: videoId }),
    );
};

/** @stability experimental */
export const movableVideo = (
  tile: Tile,
  showed: Showing,
  { isArrangeable, videoId }: Readonly<{ videoId: string; isArrangeable: boolean }>,
): Tile => {
  const { model } = showed;
  const isGrabbed = movingWith(model, model.grabbed).includes(videoId);
  const source = tile
    .class(isGrabbed && "grabbed")
    .draggable(
      { [VIDEOS]: pipe(movingWith(model, videoId), Arr.join(" ")) },
      { effectAllowed: "copyMove" },
    )
    .on("dragstart", PageMessage.Grabbed({ id: videoId }))
    .on("dragend", LET_GO);
  if (isArrangeable && canArrange(showed)) {
    return takesPlace(source, showed, videoId);
  }
  return source;
};

/** @stability experimental */
export const movableList = (item: Item, showed: Showing, { viewId }: View): Item => {
  const { dropping, grabbed } = showed.model;
  return item
    .class(
      "movable",
      grabbed === viewId && "grabbed",
      dropping === viewId && lineClass(listIds(showed), [grabbed], viewId),
    )
    .draggable({ [CARRIED_LIST]: viewId }, { effectAllowed: "move" })
    .on("dragstart", PageMessage.Grabbed({ id: viewId }))
    .on("dragend", LET_GO)
    .dropTarget({ accepts: [CARRIED_LIST], dropEffect: "move" })
    .on("dragenter", PageMessage.DraggedOver({ id: viewId }))
    .on("dragleave", LEFT)
    .on("drop", ({ data }) =>
      PageMessage.ArrangedLists({ viewId: data[CARRIED_LIST] ?? "", target: viewId }),
    );
};

/** @stability experimental */
export const takesVideos = (button: Button, showed: Showing, view: View): Button => {
  const { dropping, grabbed } = showed.model;
  const isOver = dropping === view.viewId && !listIds(showed).includes(grabbed);
  return button
    .class(isOver && "view-button-dropping")
    .dropTarget({ accepts: [VIDEOS], dropEffect: "copy" })
    .on("dragenter", PageMessage.DraggedOver({ id: view.viewId }))
    .on("dragleave", LEFT)
    .on("drop", ({ data }) => putIn(view, carriedVideos(data)));
};
