import { Option, Predicate, Record, Schema, pipe } from "effect";

import { Trouble } from "./folder-state.ts";

const taggedError = Schema.TaggedError;

export class FolderFailed extends taggedError<FolderFailed, { readonly brand: unique symbol }>()(
  "FolderFailed",
  { reason: Trouble, cause: Schema.Defect() },
) {}

const [lapsed, missing, foreign, unwritable] = Trouble.literals;

/** @hime5 extension.folder-failed.reasons */
const REASONS: Readonly<Record<string, typeof Trouble.Type>> = {
  NotAllowedError: lapsed,
  NotFoundError: missing,
};

const reasonOf = (cause: unknown): typeof Trouble.Type =>
  pipe(
    Option.some(cause),
    Option.filter(Predicate.isError),
    Option.flatMap(({ name }) => pipe(REASONS, Record.get(name))),
    Option.getOrElse(() => unwritable),
  );

export const folderFailed = (cause: unknown): FolderFailed =>
  FolderFailed.make({ reason: reasonOf(cause), cause });

export const foreignFile = (cause: unknown): FolderFailed =>
  FolderFailed.make({ reason: foreign, cause });
