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
    `isAscendancyStart`, `classStartIndex`.
- `edges`: `[{from, to}]`. There are no orbit-radius constants, so connections drawn
  between nodes are straight lines.
- `classes[]`: `name`, `base_str/dex/int`, `ascendancies[]`. Four classes (Marauder,
  Duelist, Shadow, Templar) have no ascendancies (inferred: not playable in PoE2 yet).

## Keyword tags in stats

Stat text carries markup: `[Tag]` or `[Tag|Display text]`, e.g.
`[Companion|Companions] deal 15% increased Damage`. There are about 255 tag kinds. Matching
on a tag is more precise than matching free text. For display, the markup is cleaned:
`[A|B]` becomes `B` and `[A]` becomes `A`.
