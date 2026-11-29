---
title: Sources
description: Which sources game facts come from, in what order of trust, and how to cite them.
---

# Sources

## Policy

1. **Official first.** Grinding Gear Games (GGG) sites, patch notes and announcements win
   when sources disagree.
2. **Popular community databases second.** Use them for data that official sites don't
   publish, such as item, skill and modifier tables.
3. **Everything else** (forums, videos, guides) is only a lead. Confirm it against 1 or 2
   before recording it.

Every game fact recorded in `docs/` names its source and the **game patch/league** it
applies to. PoE2 changes with every patch, so a fact without a version can't be trusted.

**Access** records how the source can be read: `api`, `html` (a plain request works) or
`browser` (it needs JS to render). `?` means not checked yet.

## Verified sources

| Source | Kind | Access | What it's good for | Checked |
|---|---|---|---|---|
| [grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export) — `data.json` | official | `api` (plain HTTPS, CORS `*`, `max-age=300`) | The full passive tree: nodes, stats, coordinates, edges, classes, ascendancies. `assets/*.webp` + `*.json`: node icons, frames and backgrounds, with the same access and CORS | 2026-11-28, export 0.5.5 = game 0.5.5h |
| [PoE2 patch notes forum](https://www.pathofexile.com/forum/view-forum/2212) | official | `html` (thread titles sit a few lines above `post_date`) | Current game version | 2026-11-28, newest 0.5.5h |
| [poe2db.tw](https://poe2db.tw/us/) | community DB | `html` | Data extracted from the game client: gem tags, mods | 2026-11-28 |
| [poe2wiki.net](https://www.poe2wiki.net/) | community wiki | `browser` (Anubis anti-bot page, needs JS) | Mechanics explanations | 2026-11-28 |

Official tree export, versioning quirk: tags and Releases stop at 0.5.2. Later versions
exist only as commits on `main` (`bd87e65` = "0.5.5"), so pin a version by commit SHA.

## Unverified candidates

| Source | Kind | Access | Status |
|---|---|---|---|
| poe.ninja (PoE2 economy, builds, tree version history) | community DB | ? | unverified |
| Path of Building Community, PoE2 fork (tree as `src/TreeData/<ver>/tree.lua`) | community tool | ? | unverified |
