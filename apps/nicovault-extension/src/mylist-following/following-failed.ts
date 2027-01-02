import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class FollowingFailed extends taggedError<
  FollowingFailed,
  { readonly brand: unique symbol }
>()("FollowingFailed", { cause: Schema.Defect() }) {}
