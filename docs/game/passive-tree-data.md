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
  it directly. Nothing in the project has to be refreshed after a patch.
  - `main` means the latest version. A commit-SHA URL pins one (`bd87e65` = "0.5.5").
  - The version label is the first line of the commit message, read from the GitHub commits
    API (`GET /repos/grindinggear/poe2-skilltree-export/commits/<ref>`). `data.json`
    carries no version field.
  - Tests never use the live file. They use a fake fixture, so they're stable across
    patches.

## Shape (as of export 0.5.5)

- Top-level keys: `tree`, `classes`, `groups`, `nodes`, `edges`, `skillOverrides`,
  `jewelSlots`, `min_x`/`min_y`/`max_x`/`max_y`.
- `nodes`: an object keyed by skill id (a string), plus a synthetic `root` node whose `out`
  lists the class start nodes. Every other node has:
  - absolute `x`/`y`, `name`, `stats[]`, and `in[]`/`out[]` (node ids);
  - flags: `isKeystone`, `isNotable`, `isMastery`, `isJewelSocket`, `ascendancyId`,
    `isAscendancyStart`, `classStartIndex`;
  - `icon`: an art path, e.g. `Art/2DArt/SkillIcons/passives/damage.png`, empty for some
    ascendancy nodes. See [node art](#node-art-sprite-sheets);
  - `group`, `orbit`, `orbitIndex`: the node's place on its group's orbits.
- `edges`: `[{from, to}]`. There are orbit indices but no orbit-radius constants, so
  connections drawn between nodes are straight lines (POE2-004).
- `classes[]`: `name`, `base_str/dex/int`, `ascendancies[]`. Four classes (Marauder,
  Duelist, Shadow, Templar) have no ascendancies (inferred: not playable in PoE2 yet).

## Node art (sprite sheets)

Checked 2026-11-29 on export `main` (0.5.5). Used by the tree viewer since POE2-005.

- The export repo's `assets/` folder holds sprite sheets: `<name>.webp` plus an atlas
  `<name>.json` = `{frames: {"<key>": {frame: {x, y, w, h}}}, meta: {image, scale, size}}`.
  They load live from the same commit as `data.json`, with the same CORS `*`, so there's no
  local copy.
- **Icons:** `skills` (coloured) and `skills-disabled` (greyed). The key is
  `<size><State>:<icon>`. `<size>` is `keystone` / `notable` / `normal` (everything else,
  jewel sockets and class starts included), and `<State>` is `Active` in `skills` and
  `Inactive` in `skills-disabled`. Icon sizes: normal 34, notable 49, keystone 68 px.
- **No icon** (drawn as a plain circle): all 368 masteries (their `icon` isn't in any
  sheet; `activeEffectImage` points to the large `mastery-effect-*` background art), and the
  241 nodes with an empty `icon` (ascendancy smalls and starts, 1 jewel socket).
- **Frames:** `frame`, key `frame:<name>`. Unallocated / allocated:
  `PSSkillFrame` / `PSSkillFrameActive` (small, 51 px), `NotableFrame{Unallocated,Allocated}`
  (76), `KeystoneFrame…` (109×111), `JewelFrame…` (76), `AscendancyFrameNormal…` (80),
  `AscendancyFrameNotable…` (103×102), `AscendancyStartNode` (45). Class starts have no frame.
- **Size on the tree (inferred):** atlas pixels ≈ tree units. The sheets are pre-scaled
  (`meta.scale` 0.5), and the frame sizes match node spacing (the closest nodes on an orbit
  are 85 units apart) and the circle radii the viewer already used.
- Not used yet: `group-background`, `background-<class>`, `jewel`, `jewel-radius`,
  `mastery-effect-*`, `line`.

## Keyword tags in stats

Stat text carries markup: `[Tag]` or `[Tag|Display text]`, e.g.
`[Companion|Companions] deal 15% increased Damage`. There are about 255 tag kinds. Matching
on a tag is more precise than matching free text. For display, the markup is cleaned:
`[A|B]` becomes `B` and `[A]` becomes `A`.
