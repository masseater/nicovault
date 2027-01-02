import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class NiconicoFailed extends taggedError<
  NiconicoFailed,
  { readonly brand: unique symbol }
>()("NiconicoFailed", {
  reason: Schema.Literals(["loggedOut", "mylistFull", "itemsFull", "mylistsFull", "unknown"]),
  code: Schema.String,
  message: Schema.String,
  isPassing: Schema.Boolean,
  isHeld: Schema.Boolean,
}) {}
