# nicovault-extension

This workspace is the browser extension: the content script for Niconico, the service worker, and the vault page that Effect UI draws.

- `src/content/` runs on Niconico pages. Do not import the settings of the decision models or `src/judge/` there.
- Draw the page with Effect UI and the parts of `@r_masseater/dorvelin`, and keep their look in `src/vault/styles.css`.
- Niconico changes its markup without notice. Find its elements by `data-element-name` and links, not by class names.
