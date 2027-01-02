import { Schema } from "effect";

const taggedError = Schema.TaggedError;

export class JudgeFailed extends taggedError<JudgeFailed, { readonly brand: unique symbol }>()(
  "JudgeFailed",
  {
    reason: Schema.Literals([
      "unset",
      "denied",
      "unauthorized",
      "rejected",
      "busy",
      "unreachable",
      "unreadable",
      "unsaved",
    ]),
  },
) {}
