import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class SyncFailed extends taggedError<SyncFailed, { readonly brand: unique symbol }>()(
  "SyncFailed",
  { cause: Schema.Defect() },
) {}
