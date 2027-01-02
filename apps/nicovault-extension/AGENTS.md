# nicovault-extension

This workspace is the browser extension: the content script for Niconico, the service worker, and the vault page that Effect UI draws.

- `src/content/` runs on Niconico pages. Do not import the settings of the decision models or `src/vault/judge/` there.
- Draw the page with Effect UI and the parts of `@r_masseater/dorvelin`, and keep their look in `src/vault/styles.css`.
- Niconico changes its markup without notice. Find its elements by `data-element-name` and links, not by class names.
- Each directory under `src/`, `src/vault/` and `src/vault/page/` is one feature, and the others import it only through its `index.ts`. A directory inside a feature belongs to that feature alone.
- Decide what an `index.ts` exports from what a caller wants done. Do not export a stored value, a command, a query, an error or a limit for another module to combine; export the service or the part that combines them.
- `Niconico`, `MylistFollowing` and `Judge` are the only ways to reach Niconico, its mylists and the decision models. Requests, permissions and stored settings stay inside them.
- `SyncedFolder` is the only way to the folder on the computer. The service worker writes it, because it goes on after the vault page closes. Do not overwrite a file that it has not read.
- Scripts talk to the service worker only through `tellWorker`, `askViews` and `askPlace` of `src/worker-protocol/`.
- A feature of the vault page exports its parts, its updates and its layer, one of each. A dialog or a panel with its own messages and queries is a component that reports through its events. The files directly under `src/vault/page/` put the features together. Of these, a feature may import only `cover.ts` and `shown-values.ts`.
- `src/vault/page/session/` holds the model, the messages and the queries that several features share. Do not import a feature there.
- A GitHub Release takes its name from `version` in `src/manifest.ts`. Raise the version in the change that a release will hold.
