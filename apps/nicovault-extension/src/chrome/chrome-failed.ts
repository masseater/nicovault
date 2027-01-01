import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class ChromeFailed extends taggedError<ChromeFailed, { readonly brand: unique symbol }>()(
  "ChromeFailed",
  { cause: Schema.Defect() },
) {}
