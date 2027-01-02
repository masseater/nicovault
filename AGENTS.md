# nicovault

Follow `mstyle`, a skill in the `mstyle` plugin of [masseater/agent-plugins](github:masseater/agent-plugins) that says which skills to load in each situation. The project settings of Claude Code enable that plugin and `mstyle-principles`, and `vp install` puts the other skills in `.agents/skills/`.

Each workspace has its own AGENTS.md describing it and the rules that apply only there. Read it before changing that workspace.

This repository holds NicoVault, a Manifest V3 browser extension that saves Niconico videos to one local pool in a click and sorts them with filters and decision models. It has no server and no Cloudflare resource.

## Tech stack

The base stack is TypeScript 7, Effect 4, Effect UI and Vite+.

## Commands

- `vp run -r build` writes the unpacked extension, which Chromium loads with "Load unpacked", and the zip file of a release.
- `gh workflow run release-extension.yml` builds the zip from main and puts it on a GitHub Release. Run it only when the owner asks for a release.
- `vp run verify` runs every check in this repository except the tests. The pre-push hook and the stop hook run it.
- `vp run ci` runs verify and every test. The `verify` workflow runs it on each push to main; tests do not run before a push.
- To run one test, run `vp test run <file>` in that package's directory.
- After a change, run `vp run -r test` at the repository root. It runs the tests of each workspace and skips those the change cannot affect.

## Rules

- Build every check of the repository into msch. Do not create checks anywhere else.
- Do not write the owner's email address in this repository.
- Call a decision model only from a click on the vault page, through an `ApprovalTicket`.
- Keep `https://api.cloudflare.com/*` and `https://api.typesafe.ai/*` in `optional_host_permissions`.
