# AGENTS.md

Minimal desktop-only Obsidian plugin (`quick-copy-path`) for copying absolute filesystem paths from File Explorer.

## Commands

| Purpose | Command |
| --- | --- |
| Unit tests (`src/resolver.ts`) | `npm test` |
| Type-check & production bundle | `npm run build` |
| Build & deploy to a local vault | `OBSIDIAN_VAULT_DIR=/path/to/vault npm run deploy` |
| Live Obsidian E2E (hot-reloads plugin) | `OBSIDIAN_VAULT=<vault-name> npm run test:e2e` |

`npm run test:e2e` requires Obsidian running with the official `obsidian` CLI enabled. It mocks `navigator.clipboard.writeText` and restores selection state in `finally`.

## Non-Obvious Host Constraints & Architecture

- **Keep pure logic in `src/resolver.ts`, Obsidian glue in `src/main.ts`**: `vitest` runs in Node without Electron/Obsidian globals, so selection priority, descendant pruning, and formatting stay pure and unit-tested in `src/resolver.test.ts`.
- **Read `fileExplorerView.tree.selectedDoms` before DOM `.is-selected`**: Obsidian's File Explorer uses virtual scrolling, so off-screen selected rows unmount from the DOM. Keep the DOM query as fallback in case internal APIs change.
- **Always prune descendants on multi-select (`pruneDescendantPaths`)**: Obsidian's `Shift+Click` range selection pushes children of collapsed folders into `tree.selectedDoms`. Pruning ensures selecting a folder copies only the folder path itself.
- **Track `explorerActive` instead of mutating Obsidian's selection**: Clicking outside File Explorer (e.g., into the note editor) does not clear `tree.selectedDoms`. Gate multi-select and `lastClicked` behind `explorerActive` (updated on capture-phase `pointerdown` and `active-leaf-change`) rather than clearing Obsidian's internal selection state.
- **Never rely on `window.app`**: Always use `this.app` on the plugin instance (required by Obsidian review policy).

## Release & Privacy Rules

- **Obsidian store naming**: Keep `manifest.json` `id` (`quick-copy-path`) and `name` free of `"obsidian"` or `"plugin"`.
- **Release checklist**: Bump `version` in `manifest.json`, `package.json`, and `versions.json`; run `npm test`, `npm run build`, and `npm run test:e2e`; publish a GitHub Release whose tag matches `manifest.json` verbatim (no `v` prefix, e.g., `1.0.2`) with `main.js` and `manifest.json` attached.
- **Privacy red line (public repo)**: Never write or commit real names, personal/work emails, local `/Users/...` paths, private vault names, or personal folder/file names in source code, test fixtures, scripts, docs, commit messages, or screenshots. Before committing, verify repo-local `git config user.name` and `git config user.email` use GitHub's noreply identity (`<id>+<handle>@users.noreply.github.com`).
