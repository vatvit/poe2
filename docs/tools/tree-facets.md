---
title: Facets — classifying passives and highlighting them
description: One general model for every future question (minions, attack/defence, totems, character stats); one fixed visual grammar on the tree.
---

# Facets: classifying passives and highlighting them

**Agreed with the user on 2026-11-29**, including every recommendation below (colour by
`who` by default for the minion view). Slices: POE2-010 (format + panel), POE2-011 (shared
knowledge base), POE2-012 (facet `effect`). It replaces the minion-specific `kinds` + `groups`
model of the [passive tree viewer](passive-tree-viewer.md).

## The problem

The minion answer puts two different questions into the same visual channel, a coloured ring:
*what a passive does* (group: buff, enabler, trap) and *who gets it* (kind: Companions,
reviving, Temporary). One node can carry four rings, and nothing says which colour means what.
Future questions will add more dimensions: attack or defence, totems, character stats.
Adding a colour per dimension doesn't scale.

## The model: facets

A **facet** is one dimension along which passives are classified. Every question so far, and
every one the user has announced, is one or more facets:

| Facet | Values (examples) | Depends on the question? |
|---|---|---|
| `who` (who the stat acts on) | you, Companions, other reviving minions, Temporary minions, Totems, other allies | no |
| `effect` (what it changes) | damage › attack / spell / minion, defence › armour / evasion / ES / life / resistances, speed, resources, ailments… | no |
| `stat` (character stat or ability) | Strength, Dexterity, Intelligence, Spirit, Presence… | no |
| `verdict` (worth for a build) | buff, enabler, benefits you, trap, look-alike | **yes**: a trap for one build is fine for another |

- A facet has **values**. Values may nest (damage › attack), and each value has a label, a
  colour, the stat words that signal it, and a note.
- A passive gets a **set** of values per facet. "Minions deal 10% increased Damage" →
  `who: {companion, reviving, temporary}`, `effect: {damage}`.
- **Facets that don't depend on the question are annotated once and reused** in a shared
  knowledge base, [per stat line](#whole-tree-knowledge-base-stat-lines-poe2-011--poe2-012)
  (`tools/tree/kb/lines.json`). Only `verdict` lives in an answer. So the passives are
  classified once, not once per question.
- **An answer becomes a saved view.** It names the facets it uses, adds its own `verdict`
  annotations and reasons, and sets the default filters and colour. "Minion build" = `who`
  restricted to minions, coloured by `who`, with its `verdict`.

## The visual grammar (fixed, the same for every question)

Exactly one meaning per visual channel, and **never more than one colour on a node**:

| Channel | Means |
|---|---|
| Grey and dimmed | filtered out |
| Coloured icon and **one** ring | shown; the ring colour = the node's entry in the **colour-by** facet |
| Dashed white ring | hovered in the legend (preview) |
| Solid white ring | the pinned node |

- **Colour by** is a switch: one facet at a time colours the tree. The other facets only filter.
- **One colour per node even when it has several values.** The legend entries are the value
  *sets* that occur ("every minion", "Companions only", "Companions + reviving", "Temporary
  only"). Each entry has its own colour and count. This generalises the current "which words
  reach whom" table.

## The panel: one legend-filter table per facet

For each facet used by the view, one table. Its rows are the legend entries:

```
Who gets it                 colour   #    show
  every minion              white   217   [x]
  Companions only           blue     79   [x]
  Companions + reviving     violet   18   [x]
  Temporary only            green     6   [ ]
What it does (colour by ( ))
  buff                      orange  223   [x]
  trap                      red      11   [x]
  …
```

- **What you tick is what you see, and the swatch next to it is the colour on the tree**, in
  the table that is currently colouring.
- **A click anywhere on a row** (label, words, count) toggles its checkbox.
- Hovering a row marks its passives with the dashed ring (preview). Counts follow the
  other facets' filters.
- **A tick shows at once:** after a change, the row under the mouse stops previewing until
  the mouse leaves it. Otherwise the preview would keep an unticked row's passives on screen.
- The radio on a facet header picks "colour by". The passive list is grouped by that facet.
- The "Who gets what" boxes (Allies ⊃ Minions …) stay as a collapsible explanation of the
  `who` values. They're documentation, not the filter.
- URL: `?answer=<slug>&f.who=…&f.verdict=…&colour=who`.

## Why this shape

- **New questions are data, not code.** Attack/defence = the `effect` facet; totems = values in
  `who`; character stats = the `stat` facet. The UI and the checker don't change.
- **Combining questions is free.** "Defensive passives for my Companions" = `who ∋
  companion` and `effect ∋ defence`, from annotations that already exist.
- **The tree stays readable** however many facets exist, because only one colours it.

## Answer format

```jsonc
{
  "title": "…", "question": "…", "analysed": "2026-11-29", "ref": "<export sha>",
  "summary": ["…"], "coverage": "companions",          // see passive-tree-viewer.md
  "colourBy": "who",                                    // the facet that colours the tree by default
  "facets": [
    { "key": "who", "label": "Which minions",
      "entries": [                                      // the legend rows, in display order
        { "values": ["companion", "reviving", "temporary"], "label": "every minion",
          "colour": "#ffa31a", "words": ["Minion", "Minions"], "note": "…", "show": true },
        { "values": ["companion"], "label": "Companions only", "colour": "#4da3ff", … },
        { "values": [], "label": "no minion", "colour": "#6f7682", "show": false }
      ],
      "map": { … } },                                   // optional explainer boxes (who is inside whom)
    { "key": "verdict", "label": "What it does for the build", "entries": [ … ] }
  ],
  "nodes": {
    "35560": { "who": ["companion", "reviving", "temporary"], "verdict": ["buff"],
               "why": "all minions with a Command skill …", "needs": "a Command skill" }
  }
}
```

- **An entry is a value set.** A node's entry in a facet is the one whose `values` equal
  the node's set (order doesn't matter). The values a facet knows are the union of its
  entries' values, so there's no separate list.
- **The checker** (`tree-query.sh --answer`) reports a node set with no entry, an unknown
  facet on a node, an entry with no colour, a `colourBy` that isn't a facet, values missing
  from the map or map values that aren't values, ids missing from the tree, and
  `genericLint` (a generic "Minions …" line must reach every minion). An id can't be
  classified twice: `nodes` has one key per id.
- **`show`** is the default tick (missing = true). URL: `f.<facet>=<entry>,<entry>`, where an
  entry key is its values joined by `+` (`-` for the empty set), plus `colour=<facet>`.
- **Coverage hits** (keyword matches that no node entry contains) get the set `["?"]` in
  **every** facet. buildAnswer adds a white "Not classified" entry to each facet, ticked, so
  they stay visible whichever facet colours the tree. White is therefore reserved.
- **Conditions are text, not state.** The old `onlyWith` (only Lifelong Friend used it) is
  now a `needs` badge ("all your minions are Companions"). The page no longer infers "your
  build" from the ticks, so the hollow "broken condition" ring is gone. The ticks mean only
  "show these passives".
- **The passive list** is grouped by the colour-by facet's ticked entries. Each row has a
  swatch per facet.

## Whole-tree knowledge base: stat lines (POE2-011 + POE2-012)

The user asked on 2026-11-29 for filters like "my attack", "minions defence" and "my
resistances" over **the whole tree**. Their choices: two combined tables ("Who" × "Effect"),
and offence split by kind (melee, ranged, spell, chaos …).

- **Classified per stat line, not per passive.** `tools/tree/kb/lines.json` maps each
  stat-line *template* to its values: the cleaned line with every number replaced by `#`
  (`Minions deal #% increased Damage`). There are 1,585 templates in export 0.5.5, covering
  2,123 distinct passives. A passive is the list of its lines' classifications, so a new
  passive made of known lines needs no work.
  ```jsonc
  { "ref": "<export sha>",
    "facets": [ { "key": "who", "label": "Who gets it",
                  "values": [ { "id": "you", "label": "me", "colour": "#…", "note": "…" }, … ] },
                { "key": "effect", "label": "What it improves", "values": [ … ] } ],
    "lines": { "Minions deal #% increased Damage": { "who": ["minions"], "effect": ["damage"] } } }
  ```
- **Value facets.** A KB facet has `values`, not `entries`: one legend row per value. A
  passive passes when **one of its lines** has a ticked value in every facet, so ticking
  "minions" + "defence" never shows a passive whose defence line is yours and whose
  minion line is damage. A count is the number of passives with such a line. The colour is
  the first ticked value, in the facet's order, among the matching lines.
- **A view uses the KB** with `"kb": "lines"` instead of `nodes` and `facets`
  (`answers/build.json`): every passive with stats is in it, except the placeholder
  ascendancy sub-trees the game doesn't offer. A line missing from the KB (a new patch) makes its passive "Not classified"
  (`?`, white, shown), so it surfaces for review. The view sets `colourBy` and the default
  ticks (`show` per value).
- **Which values and why:** [stat effects](../game/stat-effects.md) (game rules: what is
  defence, what counts as "life" …).
- The minion answer keeps its own `who` (Companion / reviving / Temporary) for now. Merging it
  into the KB is later work.

## Slices (independent where possible)

1. **Facet schema, checker and the minion answer migrated** (`who` + `verdict`), with the same
   content as today. Everything else builds on it.
2. **Legend-filter tables plus colour-by** on the page, replacing the kind rings, the map
   checkboxes and the reach table. Needs 1.
3. **Shared knowledge base**: move `who` out of the answer into `kb/who.json`, with the
   coverage check per facet. Needs 1; can run alongside 2.
4. **First new facet, `effect`** (attack / defence …), annotated over the whole tree. Needs 3
   for the file format, but the analysis itself can start alongside 2.
