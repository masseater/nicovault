import type { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Option, Record, Ref, pipe } from "effect";

import { saveViews } from "./views.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 extension.save-draft.settle-time */
const SETTLE_TIME = "300 millis";

const saveNow = Effect.fn(function* saveNow(views: readonly View[]) {
  const updatedAt = yield* Clock.currentTimeMillis;
  yield* saveViews(
    pipe(
      views,
      Arr.map((view) => ({ ...view, updatedAt })),
    ),
  );
});

export type Settling = Readonly<Effect.Success<typeof settlingViews>>;

/** @hime5 storage.settling-views.settling-views */
export const settlingViews = Effect.gen(function* settlingViews() {
  const waiting = yield* Ref.make<Readonly<Record<string, View>>>({});
  const forget = (viewIds: readonly string[]): Effect.Effect<void> =>
    Ref.update(
      waiting,
      Record.filter(({ viewId }) => !viewIds.includes(viewId)),
    );
  return {
    forget,
    flush: Ref.getAndSet(waiting, {}).pipe(
      Effect.map(Record.values),
      Effect.flatMap((views) =>
        Effect.when(saveNow(views), Effect.succeed(Arr.isArrayNonEmpty(views))),
      ),
      Effect.asVoid,
    ),
    edit: Effect.fn(function* edit(view: View) {
      const { viewId } = view;
      yield* Ref.update(waiting, Record.set(viewId, view));
      yield* Effect.sleep(SETTLE_TIME);
      const latest = yield* Ref.get(waiting);
      if (!pipe(Record.get(latest, viewId), Option.contains(view))) {
        return;
      }
      yield* forget([viewId]);
      yield* saveNow([view]);
    }),
  };
});
