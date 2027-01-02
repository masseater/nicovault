import { Schema } from "effect";

/** @hime5 extension.fetch-lists.source-list */
export const SourceList = Schema.TaggedUnion({
  Likes: {},
  WatchLater: {},
  Mylist: { id: Schema.Int, name: Schema.String, count: Schema.Int },
});
