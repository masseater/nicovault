# @nicovault/schema

This workspace holds the schemas and constants that the other workspaces share. It exports no function.

- Put a function on these schemas in `@nicovault/sorting` or `@nicovault/storage`.
- Keep the keys of the decision models behind the `./ai-config` entry, and do not import that entry from a script that runs on Niconico pages.
