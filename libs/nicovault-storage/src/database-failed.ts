import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class DatabaseFailed extends taggedError<
  DatabaseFailed,
  { readonly brand: unique symbol }
>()("DatabaseFailed", { cause: Schema.Defect() }) {}
