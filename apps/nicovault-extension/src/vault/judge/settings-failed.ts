import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class SettingsFailed extends taggedError<
  SettingsFailed,
  { readonly brand: unique symbol }
>()("SettingsFailed", { reason: Schema.Literals(["invalid", "unstored", "denied"]) }) {}
