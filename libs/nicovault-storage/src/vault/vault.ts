import type {
  PredicateSpec,
  VaultBackup,
  VaultSnapshot,
  VerdictRecord,
  VideoRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { Context } from "effect";
import type { Effect, Stream } from "effect";

import type { Wanted } from "./gather-videos.ts";
import type { VaultFailed } from "./vault-failed.ts";
import type { Draft, Placing } from "./views.ts";

type Video = typeof VideoRecord.Type;

type View = typeof ViewDefinition.Type;

/** @hime5 storage.vault.vault.ids */
type Ids = readonly string[];

export type Done<Value = void> = Effect.Effect<Value, VaultFailed>;

/** @hime5 storage.vault.undo */
export type Undo = Done<Ids>;

export type Settings = Pick<typeof VaultBackup.Type, "followsMylist">;

/** @hime5 storage.vault.choice */
type Choice = Pick<View, "viewId" | "name"> & Readonly<{ isInside: boolean }>;

export class Vault extends Context.Service<
  Vault,
  Readonly<{
    snapshots: Stream.Stream<typeof VaultSnapshot.Type, VaultFailed>;
    plays: Stream.Stream<Readonly<Record<string, number>>, VaultFailed>;
    notePlay: (videoId: string) => Done;
    changes: Stream.Stream<string, VaultFailed>;
    projectSavedIds: Done;
    videos: Readonly<{
      save: (videos: readonly Video[]) => Done;
      refresh: (videos: readonly Video[]) => Done;
      markGone: (videoIds: Ids) => Done;
      remove: (videoId: string) => Done;
      purge: (videoIds: Ids) => Done<Undo>;
      titleOf: (videoId: string) => Done<string>;
      lackingDetails: Done<Ids>;
    }>;
    lists: Readonly<{
      add: (draft: Draft, videoIds: Ids) => Done<Readonly<{ view: View; undo: Undo }>>;
      edit: (view: View) => Done;
      save: (views: readonly View[]) => Done<Undo>;
      remove: (viewId: string) => Done<Undo>;
      place: (placing: Placing) => Done<Undo>;
      gather: (wanted: Wanted, videoIds: Ids) => Done;
      choicesFor: (videoId: string) => Done<readonly Choice[]>;
    }>;
    judgments: Readonly<{
      savePredicate: (predicate: typeof PredicateSpec.Type) => Done;
      removePredicate: (predicateHash: string) => Done;
      saveVerdicts: (verdicts: readonly (typeof VerdictRecord.Type)[]) => Done;
    }>;
    backup: Readonly<{
      write: (settings: Settings) => Done<string>;
      restore: (text: string) => Done<Readonly<{ count: number; settings: Settings }>>;
    }>;
  }>
>()("@nicovault/storage/vault/vault") {}
