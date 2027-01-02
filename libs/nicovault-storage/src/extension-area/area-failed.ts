import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class AreaFailed extends taggedError<AreaFailed, { readonly brand: unique symbol }>()(
  "AreaFailed",
  { cause: Schema.Defect() },
) {}
