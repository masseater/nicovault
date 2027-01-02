import { Vault } from "@nicovault/storage";
import { Effect, ManagedRuntime, Option, pipe } from "effect";

import { ImportRunner } from "#/background/importing/index.ts";

import { answerRequest } from "./answer-request.ts";
import { FolderKeeper } from "./folder-keeper.ts";
import { openVault } from "./open-vault.ts";
import { leftTab, stopPlaying } from "./play-queue.ts";
import { workerLayer } from "./worker-layer.ts";

/** @hime5 extension.service-worker.runtime */
const runtime = ManagedRuntime.make(workerLayer);

/** @hime5 extension.service-worker.import-again */
const importAgain = ImportRunner.pipe(
  Effect.flatMap(({ goOn }) => goOn),
  Effect.ignore,
);

/** @hime5 extension.service-worker.project-again */
const projectAgain = Vault.pipe(Effect.flatMap(({ projectSavedIds }) => projectSavedIds));

/** @hime5 extension.service-worker.sync-again */
const syncAgain = FolderKeeper.pipe(Effect.flatMap(({ syncSoon }) => syncSoon));

/** @hime5 extension.service-worker.no-tab */
const NO_TAB = -1;

const tabOf = ({ tab }: chrome.runtime.MessageSender): number =>
  pipe(
    Option.fromUndefinedOr(tab),
    Option.flatMap(({ id }) => Option.fromUndefinedOr(id)),
    Option.getOrElse(() => NO_TAB),
  );

chrome.runtime.onMessage.addListener((message: unknown, sender, answer) => {
  answerRequest(message, tabOf(sender)).pipe(
    Effect.map((response) => {
      answer(response);
      return response;
    }),
    runtime.runFork,
  );
  return true;
});

chrome.action.onClicked.addListener(() => {
  runtime.runFork(openVault());
});

chrome.runtime.onInstalled.addListener(() => {
  runtime.runFork(projectAgain);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  runtime.runFork(leftTab(tabId).pipe(Effect.ignore));
});

chrome.runtime.onStartup.addListener(() => {
  runtime.runFork(stopPlaying.pipe(Effect.ignore));
  runtime.runFork(projectAgain);
  runtime.runFork(syncAgain);
});

chrome.alarms.onAlarm.addListener(() => {
  runtime.runFork(importAgain);
});

runtime.runFork(importAgain);
