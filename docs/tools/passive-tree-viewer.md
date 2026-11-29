---
title: Passive tree viewer
description: Static page and CLI that filter the whole passive tree by who a stat line helps and what it improves, and highlight the result on it.
---

# Passive tree viewer

Built in task POE2-002.

## How we use it (decided with the user, 2026-11-29)

`/tree/` is **one filter page over the whole tree**: tick rows in the filter tables, and the
matching passives light up. There are no separate answers and no question dropdown; a
bookmark (the URL) keeps a filter. The filters get more specific over time
([facets](tree-facets.md)).

You ask a question in chat. **Claude analyses the tree data**, reading and judging
mechanics rather than just matching strings, fixes or extends the classification in
`tools/tree/kb/lines.json` when needed, and replies with a **filter URL**, e.g.
`http://localhost:3038/tree/?f.who=companion&f.effect=life`.

- Check the knowledge base against the live tree: `scripts/tree-query.sh --check` (undeclared
  values, stat lines not classified yet).
- See what a filter shows, in the terminal: `scripts/tree-query.sh --filter 'f.who=companion&f.effect=life'`.

## The page (UX)

- **Filter tables, colour-by, nested rows and hover preview:** [facets](tree-facets.md#the-panel).
- **Identical small nodes are one row** ("Minion Damage ×6"). Clicking the row jumps to
  the next copy on each click.
- Each row shows a swatch per value its lines have (the label on hover). Hover a node for its
  stats; click to pin them.
- **Clear filters** unticks everything.
- **The page has no keyword search** (user's decision, 2026-11-29). A string match mixes
  passives that do different things, so on the page it misled more than it helped. Keyword
  matching stays a **command-line** tool for Claude's first sweep (`tree-query.sh`).
- Hover over a node to see its stats. Click it to pin them in the side panel.
- **Copy the pinned passive's name:** the ⧉ button next to its name, or the hotkey **C**
  (also **Ctrl/⌘+C** when no text is selected). A short "Copied" note confirms it.
- Click a list entry to centre the tree on that node.
- Drag to pan, scroll to zoom, and **Fit** resets the view.

Open it: `scripts/serve.sh`, then <http://localhost:3038/tree/>. The rules behind the
classification: [stat effects](../game/stat-effects.md) and [stat targets](../game/stat-targets.md).
More commands: [how to run](../how-to-run.md).

URL params: `f.<facet>=` and `colour=` ([facets](tree-facets.md#the-panel)), and
`?ref=<commit sha>`, which pins a version of the export (by default the one the knowledge
base was classified against). The title in the top-left corner goes back to the Home page
(`tools/index.html`, one entry per tool).

## Design

- **Static page, no build step, no framework.** Plain ES modules in `tools/tree/`:

  | File | Role |
  |---|---|
  | `query.mjs` | **Pure shared core**: stat cleaning, node types, sort order; keyword presets and tier matching for the CLI sweep. |
  | `facets.mjs` | **Pure filter core** ([facets](tree-facets.md)): the whole-tree view from the knowledge base, its checks, nested ticks, filter, colours, counts, URL state. Page and CLI. |
  | `source.mjs` | Official URLs, live loading of data + version (see [passive tree data](../game/passive-tree-data.md#source-and-loading)). |
  | `render.mjs` | Canvas drawing (arcs and straight lines between nodes, [connections](../game/passive-tree-data.md#connections-arcs-and-lines)), highlight/dim, pan/zoom, hit-testing, viewport culling. |
  | `sprites.mjs` | The game's node art (POE2-005): pure icon/frame atlas lookups, the draw size (`drawSize`: px / `meta.scale`) and the live sheet loader. |
  | `backgrounds.mjs` | The background art (POE2-009): where the ascendancy discs go, which parked sub-trees are placeholders, and the loader. |
  | `app.mjs`, `index.html` | Page wiring: URL params, filter tables, side panel. |
  | `cli.mjs` | Command line: keyword sweep, knowledge-base check, a filter's result. |

- **Keyword presets are data, not code** (command line only). To add one,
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
    node's colour-by value colour ([visual grammar](tree-facets.md#the-visual-grammar)).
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
- Tests: unit tests on `query.mjs` and `facets.mjs`, and E2E covering the filter page
  and the load errors, all against a fake tree and knowledge base. See [how to run](../how-to-run.md).
