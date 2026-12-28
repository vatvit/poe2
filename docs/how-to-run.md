---
title: How to run
description: Run, test and query the project's tools — everything goes through scripts that run in Docker.
---

# How to run

Every runtime (Node, npm, Playwright, Chromium) runs **inside Docker**, using the image
`mcr.microsoft.com/playwright:v1.57.0-jammy`. Nothing is installed on the host. All
scripts share one runner, `scripts/_docker.sh`: it mounts the project at `/work` and runs
as the host user.

| Command | Does |
|---|---|
| `scripts/test.sh [unit\|e2e\|all]` | The test gate. The first run installs dev deps into `node_modules/` (in the container). Unit = `node --test`, E2E = Playwright. |
| `scripts/serve.sh` | Serves `tools/` on <http://localhost:3038> (Ctrl-C to stop): `/` is the Home page listing the tools. A folder URL without its trailing slash (`/tree`) redirects to `/tree/`, so the page's relative imports resolve. |
| `scripts/tree-query.sh <preset\|keyword> [ref] [--counts]` | Keyword sweep on the passive tree from the command line, against the live export (the first step of an analysis; the page has no keyword search). |
| `scripts/tree-query.sh --check` | Checks the stat-line knowledge base against its export: [problems](tools/tree-facets.md#the-knowledge-base-format) and stat lines not classified yet. Exits non-zero if there are any. |
| `scripts/tree-query.sh --filter '<f.who=…&f.effect=…>' [--counts]` | What the filter page shows for those URL params, grouped by the colour-by facet. |
| `scripts/screenshot.sh [--zoom N] <filter \| -> <out.png>` | Screenshots the tree page against the live export into `test-results/<name>.png`. The filter is the page's URL params (`'f.who=companion&f.effect=life'`); `-` shows the bare tree. `--zoom N` zooms in N times: on the first listed passive, or on the middle of the bare tree, so the node icons show. |

- **Ports** come from the shared kickoff port registry (`poe2` 3038 serve, `poe2/e2e` 3039,
  `poe2/screenshot` 3040) and are defined once, in `scripts/ports.env`.
- **Tests never touch the network.** E2E routes the official URLs to
  `tests/fixtures/tree-mini.json` (fake data). Only `tree-query.sh` and `screenshot.sh`
  use the live export.
- **Generated, never hand-edited:** `node_modules/` and `test-results/`, both in
  `.gitignore`. Playwright empties `test-results/` on every run, so never keep anything
  you need there.
- **Script params are data:** each script validates its params against a fixed pattern and
  passes them quoted. A param is never executed.

## Update after a patch

The page is pinned to the export in `ref` of `tools/tree/kb/lines.json`. When the game's tree changes:

1. Set `ref` to the new export commit and run `scripts/tree-query.sh --check`: it lists the stat
   lines not classified yet. Compare the export's shape too; 1.0.0 changed how links are stored.
2. Classify them by mechanic ([stat effects](game/stat-effects.md)), and re-check the
   [named mechanics](game/named-mechanics.md): a patch can change what an old line does.
3. Drop templates that are no longer on the tree, update `classified`, and run the gate.
4. Re-check the docs in `docs/game/`: each names the version it was checked on.
