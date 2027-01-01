# @nicovault/storage

This workspace holds the storage of NicoVault in the extension origin: the IndexedDB stores, the saved ids that content scripts read from `chrome.storage.local`, backups and the settings of the decision models.

- Do not add HTTP clients here.
- Change the `videos` store only inside the `nicovault-write` lock, and write `savedIds` before the lock is released.
- Keep the API keys out of IndexedDB and backups.
