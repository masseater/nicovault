import { layer as nodeLayer } from "@effect/platform-node/NodeServices";
import {
  Array as Arr,
  Context,
  Effect,
  FileSystem,
  Layer,
  Path,
  Record,
  Ref,
  Schema,
  String as Str,
  pipe,
} from "effect";
import type { Scope } from "effect";
import { chromium } from "playwright";
import type { BrowserContext, Route } from "playwright";
import { build } from "vite-plus";

import { MANIFEST } from "#/manifest.ts";

/** @hime5 extension.e2e.place */
const PLACE = { root: `${import.meta.dirname}/../..`, built: "dist/e2e/unpacked" };

/** @hime5 extension.e2e.patience */
const PATIENCE_MS = 10_000;

/** @hime5 extension.e2e.ai-hosts */
const AI_HOSTS: ReadonlySet<string> = new Set(["api.cloudflare.com", "api.typesafe.ai"]);

/** @hime5 extension.e2e.sure */
const SURE = 0.9;

/** @hime5 extension.e2e.manifest-text */
const ManifestText = Schema.fromJsonString(Schema.Unknown);

/** @hime5 extension.e2e.ask */
const Ask = Schema.Struct({
  state: Schema.Struct({ title: Schema.String }),
  questions: Schema.Record(Schema.String, Schema.Unknown),
});

export class Extension extends Context.Service<
  Extension,
  Readonly<{
    context: BrowserContext;
    id: string;
    asked: Ref.Ref<readonly string[]>;
    answerable: Ref.Ref<number>;
  }>
>()("nicovault-extension/e2e/extension.fixture/Extension") {}

export const act = <Value>(run: () => Promise<Value>): Effect.Effect<Value> => Effect.promise(run);

/** @hime5 extension.e2e.built */
const built = Effect.gen(function* built() {
  const path = yield* Path.Path;
  const root = path.resolve(PLACE.root);
  yield* act(() =>
    build({ root, mode: "production", logLevel: "warn", build: { outDir: PLACE.built } }),
  );
  return path.join(root, PLACE.built);
});

const allowed = Effect.fn(function* allowed(unpacked: string) {
  const files = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const folder = yield* files.makeTempDirectoryScoped();
  const copy = path.join(folder, "unpacked");
  yield* files.copy(unpacked, copy);
  const { optional_host_permissions: optional, ...manifest } = MANIFEST;
  const text = yield* Schema.encodeEffect(ManifestText)({
    ...manifest,
    host_permissions: [...manifest.host_permissions, ...optional],
  });
  yield* files.writeFileString(path.join(copy, "manifest.json"), text);
  return copy;
});

const answer = Effect.fn(function* answer(
  route: Route,
  { answerable, asked }: Pick<Extension["Service"], "asked" | "answerable">,
) {
  const posted: unknown = route.request().postDataJSON();
  const { questions, state } = yield* Schema.decodeUnknownEffect(Ask)(posted);
  const titles = yield* Ref.updateAndGet(asked, Arr.append(state.title));
  const most = yield* Ref.get(answerable);
  if (titles.length > most) {
    return yield* Effect.never;
  }
  const answers = pipe(
    questions,
    Record.map(() => SURE),
  );
  return yield* act(() => route.fulfill({ json: { result: { answers } } }));
});

/** @hime5 extension.e2e.browser */
const browser = Effect.acquireRelease(
  act(() =>
    chromium.launchPersistentContext("", {
      channel: "chrome",
      headless: true,
      locale: "ja-JP",
      viewport: { width: 1280, height: 800 },
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [
        "--enable-unsafe-extension-debugging",
        "--no-proxy-server",
        "--host-resolver-rules=MAP * ~NOTFOUND",
      ],
    }),
  ),
  (context) => act(() => context.close()),
);

const errorsIn = (context: BrowserContext): Effect.Effect<readonly string[], never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const errors: string[] = [];
      context.on("console", (message) => {
        if (
          message.type() === "error" &&
          pipe(message.location().url, Str.startsWith("chrome-extension:"))
        ) {
          errors.push(message.text());
        }
      });
      context.on("weberror", (error) => {
        errors.push(error.error().message);
      });
      return errors;
    }),
    (errors) =>
      Arr.match(errors, { onEmpty: () => Effect.void, onNonEmpty: (found) => Effect.die(found) }),
  );

const loadedFrom = Effect.fn(function* loadedFrom(context: BrowserContext, path: string) {
  const opened = yield* Effect.fromNullishOr(context.browser());
  const session = yield* act(() => opened.newBrowserCDPSession());
  const loaded = yield* act(() => session.send("Extensions.loadUnpacked", { path }));
  return loaded.id;
});

const launched = Effect.fn(function* launched(path: string) {
  const context = yield* browser;
  context.setDefaultTimeout(PATIENCE_MS);
  yield* errorsIn(context);
  const asked = yield* Ref.make<readonly string[]>([]);
  const answerable = yield* Ref.make(Number.POSITIVE_INFINITY);
  const services = yield* Effect.context();
  const run = Effect.runPromiseWith(services);
  yield* act(() =>
    context.route(
      ({ hostname }) => AI_HOSTS.has(hostname),
      (route) => run(answer(route, { asked, answerable })),
    ),
  );
  const id = yield* loadedFrom(context, path);
  return { context, id, asked, answerable };
});

/** @hime5 extension.e2e.shipped-extension */
export const shippedExtension = Layer.effect(Extension, built.pipe(Effect.flatMap(launched))).pipe(
  Layer.provide(nodeLayer),
  Layer.orDie,
);

/** @hime5 extension.e2e.allowed-extension */
export const allowedExtension = Layer.effect(
  Extension,
  built.pipe(Effect.flatMap(allowed), Effect.flatMap(launched)),
).pipe(Layer.provide(nodeLayer), Layer.orDie);

export const openVault = Effect.fn(function* openVault() {
  const { context, id } = yield* Extension;
  const page = yield* act(() => context.newPage());
  yield* act(() => page.goto(`chrome-extension://${id}/vault.html`));
  return page;
});
