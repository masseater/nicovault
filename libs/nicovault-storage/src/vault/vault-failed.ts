import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class VaultFailed extends taggedError<VaultFailed, { readonly brand: unique symbol }>()(
  "VaultFailed",
  { cause: Schema.Defect() },
) {}
