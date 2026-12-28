---
title: Facets — the filter page over the whole tree
description: One page of filter tables over every passive (who gets it × what it improves, nested values), one colour per node, and the stat-line knowledge base behind it.
---

# Facets: the filter page over the whole tree

**Decided with the user on 2026-11-29.** There are no separate answers and no question
dropdown. `/tree/` is **one page of filter tables over the whole tree**, and the filters
get **more and more specific** over time, through nested values and new tables. A bookmark
(the URL) keeps a filter. Earlier slices: POE2-010 (panel), POE2-011 (knowledge base),
POE2-012 (`effect`).

## The model

- A **facet** is one dimension along which stat lines are classified. Each facet is one
  filter table on the page.

  | Facet | Values |
  |---|---|
  | `who`: whose power it raises | me · minions › Companions, other reviving, Temporary · totems · allies |
  | `effect`: what it improves | melee › axe, mace, sword, dagger, flail, spear, quarterstaff · ranged › bow, crossbow, grenade · spells · physical · fire/cold/lightning · chaos · ailments · crits · speed · damage (any kind) · defence · life · mana · resistances · control · Rage · other · **downside** |

- **Classified per stat line, not per passive**, in one knowledge base,
  `tools/tree/kb/lines.json`. A passive is the list of its lines' classifications, so a new
  passive made of known lines needs no work. The game rules for each value are in
  [stat effects](../game/stat-effects.md) and [stat targets](../game/stat-targets.md).
- **Values nest** (a value has `parent`). A line is tagged at the level it applies to:
  "Minions deal …" is `minions` (every minion), "Companions deal …" is `companion`,
  "Damage with Maces" is `mace`, "Melee Damage" is `melee`.
- **Downsides** ("Minions have 10% reduced Attack Speed", "10% increased Damage taken")
  have effect `downside` only, so they never match an improvement row. Ticked, they show in
  the warning colour.
- The minion build's verdict (buff, enabler, trap) was dropped: the filters show what a line
  does, not whether a build wants it.

## The filter

- **A row stands for its leaf values:** a leaf is itself; a parent row stands for all its
  children. Ticking a parent ticks its children; a parent with only some children ticked
  shows a half-tick.
- **A line matches a facet** when its value is ticked, or is a parent of a ticked value: a
  generic line applies to every child. Ticking "mace" shows the mace lines *and* the
  generic melee and attack lines, because they help a mace too. Ticking "Companions" shows
  Companion lines and the generic "Minions …" and "Allies in your Presence" lines.
- **A facet with nothing ticked doesn't filter.** With nothing ticked anywhere, nothing is
  highlighted (the plain tree). Tick "minions" alone: every line that reaches minions.
  Add "life": minions' life.
- **A passive is shown when one of its lines matches every facet.** So "minions" +
  "defence" never shows a passive whose defence line is yours and whose minion line is
  damage.
- **A node with a choice** (`variantEffects`) counts with every option's lines; the tooltip lists
  the options.
- A line missing from the knowledge base (a new patch) is "Not classified" (`?`, white). It
  appears as an extra row in every facet, so it can be reviewed.

## The visual grammar

Exactly one meaning per visual channel, and **never more than one colour on a node**:

| Channel | Means |
|---|---|
| Grey and dimmed | filtered out |
| Coloured icon and **one** ring | shown; the colour of its first matching value in the **colour-by** facet |
| Dashed white ring | hovered in the legend (preview) |
| Solid white ring | the pinned node |

- **Colour by** is a radio on each table header: one facet at a time colours the tree.
- **A node's colour:** among its matching lines' values in the colour-by facet, the first in
  table order. A generic line gets its parent's colour, a specific one the child's colour.

## The panel

```
Who gets it                          colour by ( )
  [ ] me                               3268
  [-] minions                           200
      [x] Companions                    120
      [ ] other reviving minions         80
  …
What it improves                     colour by (•)
  [ ] melee                             625
      [ ] axe                            12
  …
```

- One table per facet; child rows are indented under their parent.
- **What you tick is what you see**, and the swatch is the colour on the tree (in the table
  that is colouring).
- **A click anywhere on a row** toggles its checkbox. **A tick shows at once:** after a change,
  the row under the mouse stops previewing until the mouse leaves it.
- Hovering a row marks its passives with the dashed ring (preview), as if it were ticked.
- A count is the number of passives with a line in that row that also passes the other
  facets.
- The passive list below is grouped by the colour-by facet; each row has a swatch per value
  it has.
- URL: `/tree/?f.who=companion&f.effect=melee,life&colour=effect`. A parent id stands for all
  its children, and the page writes a fully ticked parent as one id. Unknown ids are ignored.

## The knowledge base format

```jsonc
{ "ref": "<export sha the lines were classified against>", "classified": "2026-11-29",
  "facets": [
    { "key": "who", "label": "Who gets it", "values": [
        { "id": "minions", "label": "minions", "colour": "#…", "note": "…" },
        { "id": "companion", "parent": "minions", "label": "Companions", "colour": "#…" }, … ] },
    { "key": "effect", "label": "What it improves", "values": [ … ] } ],
  "lines": { "Minions deal #% increased Damage": { "who": ["minions"], "effect": ["damage"] } } }
```

- A **template** is the cleaned stat line with every number replaced by `#`.
- `values` are in table order; a child follows its parent. A parent's children are the
  values that name it as `parent` (one level deep).
- The page loads the tree at the knowledge base's `ref`, so the lines always match.
- **The checker** (`scripts/tree-query.sh --check`) reports a line value that isn't
  declared, a `parent` that isn't a value, and the lines of the current tree that aren't in
  the knowledge base. Placeholder ascendancy sub-trees the game doesn't offer are left out.
