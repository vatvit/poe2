---
title: Passive tree viewer
description: Static page and CLI that answer questions about the passive tree and highlight the answer on it.
---

# Passive tree viewer

Built in task POE2-002.

## How we use it (agreed with the user, 2026-11-28)

You ask a question in chat. **Claude analyses the tree data**, reading and judging
mechanics rather than just matching strings, and replies with a **URL to the answer**:
`http://localhost:3038/tree/?answer=<slug>`. The page shows Claude's classification: one
colour per group, a reason per node, and a summary.

- An **answer** is a file, `tools/tree/answers/<slug>.json`. It's analysed knowledge, kept
  as project history and reusable.
  - `title`, `question`, `analysed` (date).
  - `ref`: the export commit the ids were checked against. The page loads that version, so
    the ids always match.
  - `summary[]`: the key takeaways.
  - Optional `kinds[]`: **whom** a passive can affect, for the "My build has" filter. Each
    has an `id`, a `label`, a one-letter `short` badge and `default` (on or off).
  - Optional `map`: the **relations map** of who is inside whom. It's a tree of boxes,
    each `{label | kind, words[], note, children[]}`. A box with `kind` is one of `kinds`
    and is a selectable leaf. The checker reports a kind missing from the map, or a map kind
    that's unknown. The map shows **what is what** (Companions, other reviving and Temporary
    minions are siblings under Minions). The kinds stack one per line, in map order, which
    is the same order as the C/R/T tick columns of the reach table.
  - Optional `reach[]`: **which words reach whom**, one row per set of kinds a passive can
    reach: `{kinds[], words[], note}` (e.g. Revive/Spirit → Companions + other reviving).
    The checker reports any kind set used by a node that has no row.
  - `groups[]`: **what** a passive does, one colour each. Fields: `key`, `label`, `colour`,
    `note`, `for` (the group's default kinds; `[]` means it affects none of them),
    `hidden` (off by default, e.g. look-alikes), and `nodes: {id: why}`.
  - A node's value is a reason string, or an object `{why, for, onlyWith, needs}`:
    - `for` overrides the group's kinds.
    - `onlyWith`: the node only works if **every** kind in your build is in this list
      (Lifelong Friend: only Companions).
    - `needs`: a condition shown as a badge ("a Command skill", "in your Presence").
  - Optional `coverage`: a preset name. The page then adds a white **"Not classified"**
    group: keyword hits that no group contains. After a patch, that's where new or changed
    nodes show up for review.
- Check an answer against its export: `scripts/tree-query.sh --answer <slug> [--for a,b]`.
  It reports ids missing from the tree, duplicates, and the "Not classified" list.

## Answer view (UX)

- **Relations map = "My build has".** The `map` is drawn as nested boxes (Allies ⊃
  Minions ⊃ Reviving ⊃ Companions …), each with the stat words that reach it. The kind
  boxes have checkboxes and show how many passives reach that kind (`?for=companion,temporary`).
  Hovering a kind box previews what adding it would show on the tree.
  Below it, the **"Which words reach whom"** table has one row per `reach` set, a ✓ per kind,
  and the number of passives with exactly that set. Hovering a row shows only those passives
  on the tree. A passive shows if it affects
  any kind you ticked. A passive whose `onlyWith` your build breaks stays
  listed, marked ⚠, and is drawn as a hollow ring on the tree.
- **Group checkboxes** in each group header show or hide that group on the tree and in
  the list (`?groups=buff,trap`). Look-alikes are hidden by default.
- **Identical small nodes are one row** ("Minion Damage ×6"). Clicking the row jumps to
  the next copy on each click.
- Each row shows kind badges (C / R / T) and a `needs` badge. Hover a node for its stats
  plus the reason; click to pin them.

## What it does

The page shows either an **answer** (above), or a quick **preset**/keyword search, a
plain string match useful for exploring. Either way it lists the passives grouped by tier
or group, and highlights them on the whole tree, dimming everything else.
- **The dropdown has two sections.** *Analysed answers* (`ANSWERS` in `source.mjs`; the
  unit tests check each one has a file) opens `?answer=<slug>` with the "Who gets what"
  map. *Keyword search* holds the presets. A keyword view starts with a note that it is
  only string matching, with links to the analysed answers. That way the preset
  "Passives affecting Companions" can't be mistaken for the analysis.
- Hover over a node to see its stats. Click it to pin them in the side panel.
- **Copy the pinned passive's name:** the ⧉ button next to its name, or the hotkey **C**
  (also **Ctrl/⌘+C** when no text is selected). A short "Copied" note confirms it.
- Click a list entry to centre the tree on that node.
- Drag to pan, scroll to zoom, and **Fit** resets the view.

The first answer is the minion build, built on [Companions](../game/companions.md) and [stat targets](../game/stat-targets.md).

- Open it: `scripts/serve.sh`, then <http://localhost:3038/tree/?answer=minions>.
- Ask from the command line: `scripts/tree-query.sh companions` (or any keyword).
- More commands: [how to run](../how-to-run.md).

URL params: `?answer=<slug>` (with `for=` and `groups=`), `?q=<preset or keyword>`, and `?ref=<commit sha>`, which
pins a version of the export (an answer brings its own `ref`).
With no params (`/tree/`) the page shows the whole tree with nothing highlighted, ready for a
question. The title in the top-left corner goes back to the Home page (`tools/index.html`, one
entry per tool).

## Design

- **Static page, no build step, no framework.** Plain ES modules in `tools/tree/`:

  | File | Role |
  |---|---|
  | `query.mjs` | **Pure shared core**: presets, tier matching, stat cleaning, node types. Used by both the page and the CLI, so their answers always agree. |
  | `source.mjs` | Official URLs, live loading of data + version (see [passive tree data](../game/passive-tree-data.md#source-and-loading)). |
  | `render.mjs` | Canvas drawing (straight lines between nodes), highlight/dim, pan/zoom, hit-testing, viewport culling. |
  | `sprites.mjs` | The game's node art (POE2-005): pure icon/frame atlas lookups and the live sheet loader. |
  | `app.mjs`, `index.html` | Page wiring: URL params, controls, side panel. |
  | `cli.mjs` | Command-line output of the same query. |

- **A question is data, not code.** To add a question, add an entry to `PRESETS` in
  `query.mjs`: a label, plus ordered tiers, each with a label, a colour and a rule. A
  node goes in the **first** tier it matches. A rule is:
  - `{tag: 'Minion'}`: exact keyword tag, so `[TemporaryMinion…]` doesn't match; or
  - `{text: 'companion'}`: case-insensitive, on the name and the cleaned stats; or
  - `{any: [...]}`.

  A free keyword becomes a single tier, `{any: [{tag}, {text}]}`.
- **Canvas** rendering keeps about 5k nodes and 6k connections smooth.
- **Node art (POE2-005).** Once the official sprite sheets load (same `ref` as the tree, see
  [node art](../game/passive-tree-data.md#node-art-sprite-sheets)), a node at least 10 px on
  screen is drawn as its game icon plus its type's frame. Smaller ones, and nodes with no
  icon (masteries, some ascendancy nodes), stay circles.
  - Highlighted: coloured icon, *allocated* frame, and a ring in the group colour around it.
  - Ring-only (a condition the build breaks): greyed icon plus the ring.
  - Everything else while a highlight is on: greyed icon, dimmed.
  - If the sheets fail to load, the page stays on circles. `body[data-icons]` is `on`/`off`.
- Tests: unit tests on `query.mjs`, and E2E covering the success path, the keyword search
  and the load error, all against a fake fixture. See [how to run](../how-to-run.md).
