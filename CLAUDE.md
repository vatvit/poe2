# POE2 — instructions for Claude

Project knowledge lives in `docs/`. Start at `docs/_index.md`, and see `docs/sources.md` for
which sources to trust.

## External access (granted by the user, 2026-11-28)

- **Web search:** allowed freely in this project, no need to ask.
- **Fetching sources:** pick the lightest method that works, in this order:
  1. **Script requests** (HTTP/JSON/HTML fetched by a script). If the fetch will be repeated,
     put it in a project `.sh` script that runs in Docker; don't use ad-hoc host runtimes.
  2. **Browser** (Claude in Chrome), **only** when the data needs the page to render or JS
     events to fire and no request-based route exists. When you use it, say why requests
     weren't enough.
- Once you know which method a source needs, record it in `docs/sources.md` so nobody
  has to work it out again.

## Git (granted by the user, 2026-11-29)

- In this project you may `git add`, commit and push without asking, once the gate
  (`scripts/test.sh`) is green.

## Answering game questions

- **Passive tree questions: analyse, don't string-match** (user's instruction). Read the
  candidate stat lines (keyword search is only the first sweep) and judge each by game
  mechanics (`docs/game/`). The answer is a **filter on the one page**, never a separate
  answer file (user's decision, 2026-11-29). If a line is misclassified or a finer filter is
  needed, fix `tools/tree/kb/lines.json` (format in `docs/tools/tree-facets.md`) and check it
  with `scripts/tree-query.sh --check`: no `! check:` problems, nothing unclassified. Reply
  with the filter URL (`http://localhost:3038/tree/?f.who=…&f.effect=…`) plus the key
  findings. Make sure `scripts/serve.sh` is running.
- Mechanics learned during an analysis go into `docs/game/<topic>.md`.
- Run runtimes only through the `scripts/*.sh` wrappers. A host hook blocks any command
  line that names `node`/`npm`, even inside `docker run`.
