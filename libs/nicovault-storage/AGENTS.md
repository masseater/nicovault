# @nicovault/storage

This workspace holds the storage of NicoVault in the extension origin: the IndexedDB stores, the saved ids that content scripts read from `chrome.storage.local`, and backups.

- Everything that reads or changes the vault goes through the service `Vault`. Add a method there that says what the caller wants, and do not export a table, a key, a lock or a change.
- A method that can be taken back returns its `undo`. `lists.edit` waits until the edits settle, and the other methods take a waiting edit into account.
- Do not add HTTP clients here.
- Change the `videos` store only inside the `nicovault-write` lock, and write `savedIds` before the lock is released.
- Keep the API keys, which the extension stores itself, out of IndexedDB and backups.
- `VaultBackup` is also the file that the extension keeps in a folder of the computer. Add a field as optional, because files of older versions are read again.
- Read and write `chrome.storage.local` through `storedValue` and `storedEntries` of the `./extension-area` entry, which bind a key to its schema.
- `src/vault/stored-shape.test.ts` pins the store names, keys and indexes that installed extensions hold. Write a migration before changing what it expects.
