# nicovault-extension

This workspace is the browser extension: the content script for Niconico, the service worker, and the vault page that Effect UI draws.

- `src/content/` runs on Niconico pages. Do not import the settings of the decision models or `src/judge/` there.
- Draw the page with Effect UI and the parts of `@r_masseater/dorvelin`, and keep their look in `src/vault/styles.css`.
- Niconico changes its markup without notice. Find its elements by `data-element-name` and links, not by class names.
- Each directory under `src/` and `src/vault/` is one feature, and the others import it only through its `index.ts`. A file directly under `src/vault/` is shared by several features.
- Scripts talk to the service worker only through `tellWorker`, `askViews` and `askPlace` of `src/worker-protocol/`.
- A feature of the vault page exports its parts, its updates and its layer. `src/vault/page/` puts them together, and no feature imports `src/vault/page/`.
- `src/vault/session/` holds the model, the messages and the queries of the page. Do not import a feature there.
