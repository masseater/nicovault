import { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Option, Record, Schema, pipe } from "effect";

import { ALL_VIDEOS, storable } from "#/vault/catalog/index.ts";
import type { View } from "#/vault/catalog/index.ts";
import type { PageModel } from "#/vault/session/index.ts";

type Drafted = Pick<typeof PageModel.Type, "drafts">;

/** @hime5 extension.drafts.is-stored-shape */
const isStoredShape = Schema.is(ViewDefinition);

export const savable = (view: View): Option.Option<View> =>
  pipe(
    Option.some(storable(view)),
    Option.filter(({ viewId }) => viewId !== ALL_VIDEOS.viewId),
    Option.filter((checked) => isStoredShape(checked)),
  );

const unsaved = ({ drafts }: Drafted): readonly View[] =>
  pipe(drafts, Record.values, Arr.map(savable), Arr.getSomes);

export const withUnsaved = (model: Drafted, views: readonly View[]): readonly View[] =>
  pipe(
    views,
    Arr.map((view) =>
      pipe(
        unsaved(model),
        Arr.findFirst(({ viewId }) => viewId === view.viewId),
        Option.match({
          onNone: () => view,
          onSome: (draft) => ({ ...draft, order: view.order }),
        }),
      ),
    ),
  );
