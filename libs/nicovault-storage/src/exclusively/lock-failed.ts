import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class LockFailed extends taggedError<LockFailed, { readonly brand: unique symbol }>()(
  "LockFailed",
  { cause: Schema.Defect() },
) {}
