---
title: Passive tree data
description: Where the PoE2 passive tree data comes from, how tools load it, and the fields we rely on.
---

# Passive tree data

## Source and loading

- The source is GGG's official export, `data.json` in
  [grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export).
  Its access details are in [sources](../sources.md#verified-sources).
- **Decision: no local copy. Tools fetch the export live** (user, 2026-11-28, see task
  POE2-002). The file sends `access-control-allow-origin: *`, so a browser page can load
  it directly. After a patch the knowledge base has to be brought to the new export:
  [update after a patch](../how-to-run.md#update-after-a-patch).
  - `main` means the latest version. A commit-SHA URL pins one (`1a72b08` = "1.0.1").
  - The version label is the first line of the commit message, read from the GitHub commits
    API (`GET /repos/grindinggear/poe2-skilltree-export/commits/<ref>`). `data.json`
    carries no version field.
  - Tests never use the live file. They use a fake fixture, so they're stable across
    patches.

## Shape (as of export 1.0.1)

- Top-level keys: `tree`, `classes`, `groups`, `nodes`, `skillOverrides`,
  `jewelSlots`, `min_x`/`min_y`/`max_x`/`max_y`.
- `nodes`: an object keyed by skill id (a string), plus a synthetic `root` node whose `out`
  lists the class start nodes. Every other node has:
  - absolute `x`/`y`, `name`, `stats[]`, and `in[]`/`out[]` (node ids);
  - flags: `isKeystone`, `isNotable`, `isMastery`, `isJewelSocket`, `ascendancyId`,
    `isAscendancyStart`, `classStartIndex`;
  - `icon`: an art path, e.g. `Art/2DArt/SkillIcons/passives/damage.png`, empty for some
    ascendancy nodes. See [node art](#node-art-sprite-sheets);
  - `group`, `orbit`, `orbitIndex`: the node's place on its group's orbits.
- **Links (changed in 1.0.0).** There is no top-level `edges` list any more: a link is an id in a
  node's `out`, and its arc data is in the node's `connections: [{to, orbit, orbitX, orbitY}]`.
  `treeEdges()` in `tools/tree/edges.mjs` reads both shapes. How each one is drawn: see
  [connections](#connections-arcs-and-lines).
- `variantEffects: [{effect}]` (new in 1.0.0, 21 nodes): the node is a choice. Each `effect` is a key
  in `skillOverrides`, which holds the option's name and stats; the node's own `stats` are often
  empty. `nodeOptions()` / `nodeStats()` in `tools/tree/query.mjs` read them.
- **Class-specific start nodes:** `classes[].overridePairs` maps a node id to the `skillOverrides`
  entry that replaces it for that class (8 classes in 1.0.1, 18–35 nodes each). The viewer shows the
  shared version; the swap comes with the class picker (POE2-013).
- `classes[]`: `name`, `base_str/dex/int`, `ascendancies[]`. Marauder and Templar
  have no ascendancies (inferred: not playable yet). Duelist (Master at Arms, Knight) and Shadow
  (Assassin, Infiltrator) arrived in 1.0.0.

## Connections: arcs and lines

Checked 2026-12-28 on export 1.0.1. 6632 links (from `root` excluded):
- **1999 carry `orbit`, `orbitX`, `orbitY`: an arc** centred at (`orbitX`, `orbitY`). Both
  nodes are exactly the same distance from it, and that radius is fixed per `orbit` index:
  82, 164, 334, 488, 657, 839, 250, 1076, 1320 for 0–8 (the same radii as the `line` sheet's
  orbit arcs). Most are the long curves *between* clusters. The arc goes the short way round.
- **232 carry only `orbit`, and about 4400 carry nothing.** Among them, edges between two
  nodes of the **same group on the same orbit (not 0)** are drawn in the game as an arc around
  the group centre (the cluster rings), as Path of Building does. Every other edge is a straight line.
- So the orbit radii above are the `orbitRadii` constants the export doesn't list; PoB's 0.5
  constants (82, 162, 335, 493, 662, 846, 251, 1080, 1322) differ by a few units.

## Node art (sprite sheets)

Checked 2026-12-28 on export 1.0.1: every node icon is in the sheets. Used by the tree viewer since POE2-005.

- The export repo's `assets/` folder holds sprite sheets: `<name>.webp` plus an atlas
  `<name>.json` = `{frames: {"<key>": {frame: {x, y, w, h}}}, meta: {image, scale, size}}`.
  They load live from the same commit as `data.json`, with the same CORS `*`, so there's no
  local copy.
- **Icons:** `skills` (coloured) and `skills-disabled` (greyed). The key is
  `<size><State>:<icon>`. `<size>` is `keystone` / `notable` / `normal` (everything else,
  jewel sockets and class starts included), and `<State>` is `Active` in `skills` and
  `Inactive` in `skills-disabled`. Icon sizes: normal 34, notable 49, keystone 68 px.
- **Masteries give nothing** (the user confirmed it in game, 2026-11-29; still true in 1.0.1). All 437
  `isMastery` nodes have empty `stats`. Their `in` links come from the
  cluster's notables, and `activeEffectImage` is the cluster's background pattern: they are
  the cluster's art, lit when you take its notables. Never classify one as a bonus.
- **No icon** (drawn as a plain circle): all 437 masteries (their `icon` isn't in any
  sheet; `activeEffectImage` points to the large `mastery-effect-*` background art), and the
  226 nodes with an empty `icon` (mostly ascendancy smalls and starts).
- **Frames:** `frame`, key `frame:<name>`. Unallocated / allocated:
  `PSSkillFrame` / `PSSkillFrameActive` (small, 51 px), `NotableFrame{Unallocated,Allocated}`
  (76), `KeystoneFrame…` (109×111), `JewelFrame…` (76), `AscendancyFrameNormal…` (80),
  `AscendancyFrameNotable…` (103×102), `AscendancyStartNode` (45). Class starts have no frame.
- **Size on the tree:** atlas px / `meta.scale` (0.5), so a frame is drawn at twice its pixel
  size: a small frame is 102 units. See the [size rule](#background-art-and-ascendancy-sub-trees).
  (Before POE2-008 the viewer drew 1 px = 1 unit, which is half size.)
- Not used for node art: `group-background`, `background-<class>` and `mastery-effect-*`
  (drawn as [background art](#background-art-and-ascendancy-sub-trees)); `jewel`,
  `jewel-radius` and `line` are not used yet.

## Background art and ascendancy sub-trees

Researched 2026-11-29 on 0.5.5, re-checked 2026-12-28 on 1.0.1 (same sheets, sizes and rules). The viewer draws the overview layout
(tile, centre ring, ascendancy discs) since POE2-009.

**Size rule: tree units = atlas px / `meta.scale`.** Every sheet has `scale: "0.5"`, so a
frame is drawn at **twice** its pixel size. Three separate fits confirm this:
- the `line` orbit arcs: `Orbit6` 429 px, `Orbit8` 554 px, `Orbit9` 674 px give radii of
  about 846, 1080 and 1322 units. (This is also where the orbit radii come from, since
  `data.json` doesn't carry them.)
- the centre ring (below): its sockets sit at about 770 px, which is ≈ 1540 units. The class
  starts are at a radius of ≈ 1470.
- the ascendancy discs (below): 1500 px is 3000 units across, so a radius of 1500. That
  holds every node of a sub-tree (the farthest is 1424 from the centre).

- the closest pair of small nodes on the tree is 101 units apart, the width of a small frame
  (51 px = 102 units): the frames just touch, as GGG lays them out (POE2-008).

| Piece | Sheet : key | Size (units) | Where |
|---|---|---|---|
| Canvas fill | `background` : `background:Background2` | 256 tile | Tiled over the whole canvas. A 106-byte file: one flat colour (`#0b0b14`), no texture. The game screen looks lighter (`#11141b`); the viewer uses that. |
| Centre ring | `group-background` : `startNode:MainCircle` (inactive), `startNode:MainCircleActive` (the chosen start highlighted in gold) | 4000 | Centred at (0, 0). Its 6 sockets are the 6 class-start nodes (`classStartIndex`). |
| Class art | `background-<class>` : `class<Class>:Class0` | 3000 disc | Inside the centre ring, centred at (0, 0), before an ascendancy is chosen. |
| Ascendancy art | `background-<class>` : `class<Class>:Class<N>` | 3000 disc | Behind the ascendancy sub-tree, at its anchor (below). |
| Mastery glyph | `mastery-effect-active` : `masteryEffectActive:<activeEffectImage>`, `mastery-effect-disabled` : `masteryEffectInactive:<…>` | 488 | Centred on the mastery node, behind its cluster. See [mastery glyphs](#mastery-glyphs-the-art-under-the-whole-tree). |

- **The class index `N`** is the ascendancy's position in `classes[].ascendancies[]` + 1.
  Class0 is the base class. Example: Witch Class1 = Infernalist, … Class3 = Lich and Class4 =
  Abyssal Lich (`Witch3b`). This was checked by eye against the Witch sheet.
- `classes[].image` / `image_offset_*` and `ascendancies[].image` point to
  `Art/2DArt/BaseClassIllustrations/*.png`, which are **not in the export**. Use the disc
  sheets.

### Mastery glyphs (the art under the whole tree)

Checked 2026-11-29 (POE2-015). The canvas tile is flat, so the art the game shows under the
whole tree is the mastery glyphs: soft emblems (a paw, a web, crossed blades, a sun …) behind
the node clusters.

- 63 designs in 1.0.1, 244 px (488 units) each, in two sheets: `mastery-effect-disabled` (grey,
  key prefix `masteryEffectInactive:`) and `mastery-effect-active` (coloured,
  `masteryEffectActive:`). The rest of the key is the node's `activeEffectImage`.
- One per mastery node (437); every `activeEffectImage` is in the sheets.
  351 masteries sit at their group's centre (orbit 0), the rest on an orbit up to 839 out.
  The glyph is centred on the mastery node. No mastery belongs to an ascendancy.
- With no points spent, the game shows them **coloured** (user's screenshot, 2026-11-29), so
  the viewer draws the `active` sheet, faded. (Inferred: the grey sheet may be the look of a
  locked cluster; not checked.)

### Ascendancy sub-trees ("outside the tree")

The main tree reaches a radius of ≈ 13.4k units. The ascendancy nodes (`ascendancyId`) are
parked in clusters in a ring further out (≈ 15k–23k). In the game, an ascendancy is drawn
**inside the centre ring**, on top of its art.

- **Anchor = the ascendancy start node + `ascendancies[].offsetX/offsetY`.** That offset is
  the same for every ascendancy of a class, has length 1332, and points from the start node
  into the sub-tree. Checked for all 26 released ascendancies:
  - the start node is exactly 1332 from the anchor;
  - every node is within 1424 of it, which fits inside the 1500 disc.
- **Overview layout** (every sub-tree visible at once): draw the Class`N` disc centred at
  the anchor, where the nodes already sit.
- **Game layout** (one chosen ascendancy): translate the sub-tree by `-anchor`. Its start
  node then lands on the centre ring facing its class start (Witch → top,
  Ranger → lower right), and the Class`N` disc replaces Class0 in the centre.
- **Skip these placeholder sub-trees.** They have nodes but no art and no anchor:
  - `Marauder1-3`, `Templar1-3`: no class entry.
  - `Ranger2`, `Druid3`, `Duelist3`, `Shadow3`: a class entry whose `name` is `null`, and no notables.
- **Abyssal Lich** has no nodes of its own. It is `Witch3` plus the `overridePairs` node swaps
  from its entry in `classes`.

## Keyword tags in stats

Stat text carries markup: `[Tag]` or `[Tag|Display text]`, e.g.
`[Companion|Companions] deal 15% increased Damage`. There are about 290 tag kinds. Matching
on a tag is more precise than matching free text. For display, the markup is cleaned:
`[A|B]` becomes `B` and `[A]` becomes `A`.
