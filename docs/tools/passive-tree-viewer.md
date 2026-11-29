---
title: Passive tree viewer
description: Static page and CLI that answer questions about the passive tree and highlight the answer on it.
---

# Passive tree viewer

Built in task POE2-002.

## How we use it (agreed with the user, 2026-11-28)

You ask a question in chat. **Claude analyses the tree data**, reading and judging
mechanics rather than just matching strings, and replies with a **URL to the answer**:
`http://localhost:3038/tree/?answer=<slug>`. The page shows Claude's classification: legend-filter
tables per facet, one colour per node, a reason per node, and a summary.

- An **answer** is a file, `tools/tree/answers/<slug>.json`. It's analysed knowledge, kept
  as project history and reusable.
  - `title`, `question`, `analysed` (date).
  - `ref`: the export commit the ids were checked against. The page loads that version, so
    the ids always match.
  - `summary[]`: the key takeaways.
  - `colourBy`, `facets[]`, `nodes{}`: how passives are classified. Format and rules:
    [facets](tree-facets.md#answer-format).
  - Or `colourBy` + `kb`: a view over the whole tree from the stat-line
    [knowledge base](tree-facets.md#whole-tree-knowledge-base-stat-lines-poe2-011--poe2-012),
    no `nodes`. The whole-tree answer `build` is one.
  - Optional `coverage`: a preset name. The page then adds a white **"Not classified"**
    entry: keyword hits that no node entry contains. After a patch, that's where new or
    changed nodes show up for review.
- Check an answer against its export: `scripts/tree-query.sh --answer <slug> [--by facet]`.
  It reports ids missing from the tree, format problems and the "Not classified" list.

## Answer view (UX)

- **Legend-filter tables, colour-by and hover marking:** [facets](tree-facets.md#the-panel-one-legend-filter-table-per-facet).
- **Identical small nodes are one row** ("Minion Damage ×6"). Clicking the row jumps to
  the next copy on each click.
- Each row shows a swatch per facet (its entry's colour, the entry label on hover) and a
  `needs` badge. Hover a node for its stats plus the reason; click to pin them.

## What it does

The page shows an **answer** (above): it lists the passives by the colour-by facet and highlights them
on the whole tree, dimming everything else.
- **The dropdown lists the analysed answers** (`ANSWERS` in `source.mjs`; the unit tests
  check each one has a file). Choosing one opens `?answer=<slug>`.
- **The page has no keyword search** (user's decision, 2026-11-29). A string match mixes
  passives that do different things, so on the page it misled more than it helped. Keyword
  matching stays a **command-line** tool for Claude's first sweep (`tree-query.sh`), and
  for an answer's `coverage` check.
- Hover over a node to see its stats. Click it to pin them in the side panel.
- **Copy the pinned passive's name:** the ⧉ button next to its name, or the hotkey **C**
  (also **Ctrl/⌘+C** when no text is selected). A short "Copied" note confirms it.
- Click a list entry to centre the tree on that node.
- Drag to pan, scroll to zoom, and **Fit** resets the view.

The answers so far:
- **Minion build**, built on [Companions](../game/companions.md) and [stat targets](../game/stat-targets.md):
  <http://localhost:3038/tree/?answer=minions> (after `scripts/serve.sh`).
- **Whole tree** ("my attack", "minions' defence", "my resistances" …), built on
  [stat effects](../game/stat-effects.md): <http://localhost:3038/tree/?answer=build>.

- Keyword sweep from the command line (Claude's first step of an analysis):
  `scripts/tree-query.sh companions` (or any keyword).
- More commands: [how to run](../how-to-run.md).

URL params: `?answer=<slug>` (with `colour=` and `f.<facet>=`, see [facets](tree-facets.md#answer-format)) and `?ref=<commit sha>`, which
pins a version of the export (an answer brings its own `ref`).
With no params (`/tree/`) the page shows the whole tree with nothing highlighted, ready for a
question. The title in the top-left corner goes back to the Home page (`tools/index.html`, one
entry per tool).

## Design

- **Static page, no build step, no framework.** Plain ES modules in `tools/tree/`:

  | File | Role |
  |---|---|
  | `query.mjs` | **Pure shared core**: presets, tier matching, stat cleaning, node types. Used by both the page and the CLI, so their answers always agree. |
  | `facets.mjs` | **Pure answer core** ([facets](tree-facets.md)): builds an answer, checks it, filters a selection, colours, counts, URL state. Page and CLI. |
  | `source.mjs` | Official URLs, live loading of data + version (see [passive tree data](../game/passive-tree-data.md#source-and-loading)). |
  | `render.mjs` | Canvas drawing (arcs and straight lines between nodes, [connections](../game/passive-tree-data.md#connections-arcs-and-lines)), highlight/dim, pan/zoom, hit-testing, viewport culling. |
  | `sprites.mjs` | The game's node art (POE2-005): pure icon/frame atlas lookups, the draw size (`drawSize`: px / `meta.scale`) and the live sheet loader. |
  | `backgrounds.mjs` | The background art (POE2-009): where the ascendancy discs go, which parked sub-trees are placeholders, and the loader. |
  | `app.mjs`, `index.html` | Page wiring: URL params, controls, side panel. |
  | `cli.mjs` | Command line: keyword sweep and answer check. |

- **Keyword presets are data, not code** (command line and `coverage` only). To add one,
  add an entry to `PRESETS` in `query.mjs`: a label, plus ordered tiers, each with a label, a colour and a rule. A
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
  - Normally: greyed icon and *unallocated* frame, as the game shows a passive not yet taken
    (POE2-015).
  - Highlighted: coloured icon, *allocated* frame (the game's taken look), and one ring in the
    node's colour-by entry colour ([visual grammar](tree-facets.md#the-visual-grammar-fixed-the-same-for-every-question)).
  - Everything else while a highlight is on: greyed icon, dimmed.
  - If the sheets fail to load, the page stays on circles. `body[data-icons]` is `on`/`off`.
  - Art is drawn at the game's size, atlas px / `meta.scale` (POE2-008).
- **Look: like the game** (user, 2026-11-29: "the tree looks like in-game", decoration only, no
  behaviour change). Colours sampled from an in-game screenshot (POE2-015): canvas `#11141b`
  (the export's tile is a flat, darker `#0b0b14`, so it isn't drawn); lines a muted tan
  `#57524a`, thicker as you zoom in. Masteries get no circle while their glyph is drawn (the
  game shows none); they can still be hovered.
- **Background art (POE2-009)**, from the same `ref`: the centre ring around
  the class starts, and each ascendancy's disc behind its parked sub-tree (the overview layout).
  Behind every node cluster, its mastery glyph, coloured and faded (POE2-015,
  [mastery glyphs](../game/passive-tree-data.md#mastery-glyphs-the-art-under-the-whole-tree)).
  With no class chosen, the base-class pictures (Class0) **take turns in the centre ring**, the
  next one every 8 s (user's decision, POE2-014). Choosing a class is POE2-013.
  It's dimmed while a highlight is on. Placeholder sub-trees the game doesn't offer are not
  drawn. Each sheet is optional; with none, the tree draws on the plain canvas colour. `body[data-bg]`
  is `on`/`off`. Rules: [background art](../game/passive-tree-data.md#background-art-and-ascendancy-sub-trees).
- Tests: unit tests on `query.mjs` and `facets.mjs`, and E2E covering the success path
  and the load error, all against a fake fixture. See [how to run](../how-to-run.md).
