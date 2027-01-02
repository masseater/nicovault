import {
  OverrideRecord,
  PredicateSpec,
  VerdictRecord,
  VideoRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { Schema } from "effect";

/** @hime5 storage.tables.store-name */
export const StoreName = Schema.Enum({
  videos: "videos",
  predicates: "predicates",
  views: "views",
  verdicts: "verdicts",
  overrides: "overrides",
});

const { videos, predicates, views, verdicts, overrides } = StoreName.enums;

/** @hime5 storage.tables.change */
export type Change =
  | Readonly<{ _tag: "Put"; store: typeof StoreName.Type; key: IDBValidKey; value: unknown }>
  | Readonly<{ _tag: "Delete"; store: typeof StoreName.Type; key: IDBValidKey }>;

export type Table<Row> = Readonly<{
  store: typeof StoreName.Type;
  schema: Schema.Codec<Row, unknown>;
  keyOf: (row: Row) => IDBValidKey;
}>;

/** @hime5 storage.tables.videos */
export const VIDEOS: Table<typeof VideoRecord.Type> = {
  store: videos,
  schema: VideoRecord,
  keyOf: ({ videoId }) => videoId,
};

/** @hime5 storage.tables.predicates */
export const PREDICATES: Table<typeof PredicateSpec.Type> = {
  store: predicates,
  schema: PredicateSpec,
  keyOf: ({ predicateHash }) => predicateHash,
};

/** @hime5 storage.tables.views */
export const VIEWS: Table<typeof ViewDefinition.Type> = {
  store: views,
  schema: ViewDefinition,
  keyOf: ({ viewId }) => viewId,
};

/** @hime5 storage.tables.verdicts */
export const VERDICTS: Table<typeof VerdictRecord.Type> = {
  store: verdicts,
  schema: VerdictRecord,
  keyOf: ({ predicateHash, videoId }) => [videoId, predicateHash],
};

/** @hime5 storage.tables.overrides */
export const OVERRIDES: Table<typeof OverrideRecord.Type> = {
  store: overrides,
  schema: OverrideRecord,
  keyOf: ({ videoId, viewId }) => [viewId, videoId],
};
