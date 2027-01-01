import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class ImportHeld extends taggedError<ImportHeld, { readonly brand: unique symbol }>()(
  "ImportHeld",
  {},
) {}
