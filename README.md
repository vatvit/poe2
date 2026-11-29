# PoE2 passive tree: filter the whole tree by what a passive does

An experiment in using Claude to talk about **Path of Exile 2** and to build small
helper tools for it.

The first tool is a **filter page over the whole passive tree**. It doesn't search for a
keyword: every stat line of every passive is classified by game mechanics, and you tick
what you want to see on the full official tree.

![The filter page: passives that improve a Companion's offence](docs/assets/filter-page.png)

<http://localhost:3038/tree/>, once you run it locally (see below).

- **Two filter tables:** *who gets it* (me; minions › Companions, other reviving,
  Temporary; totems; allies) and *what it improves* (melee › axe, mace, sword …; ranged ›
  bow, crossbow, grenade; spells, physical, fire/cold/lightning, chaos, ailments, crits,
  speed, defence, life, mana, resistances, control (stun, pin, slow …), other, and **downsides** on their own row).
- **Per stat line:** "Companions" + "life" shows a passive only if one of its lines gives
  Companions life. Ticking "mace" also shows generic melee and attack lines, because they
  help a mace too; ticking "Companions" also shows generic "Minions …" lines.
- An empty table doesn't filter. One table colours the tree (one colour per passive); hover
  a row to preview it. The URL keeps the filter, so a bookmark is a saved filter, e.g.
  <http://localhost:3038/tree/?f.who=companion&f.effect=life>.

Why a keyword search isn't enough: searching "Companion" finds 85 passives, but misses
Wild Protector (an extra Bear Companion; its text only says "Grants Skill"), and every
generic "Minion" or "Allies in your Presence" stat that also reaches your Companion. The
rules behind the classification are in [docs/game/stat-effects.md](docs/game/stat-effects.md)
and [docs/game/stat-targets.md](docs/game/stat-targets.md).

effects.md).

## Data

The tree comes **live** from Grinding Gear Games' official export,
[grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export).
Nothing is copied into this repo. The stat-line knowledge base pins the export version it
was classified against (currently 0.5.5). Mechanics are cross-checked with
[poe2db.tw](https://poe2db.tw) and [poe2wiki.net](https://www.poe2wiki.net); see
[docs/sources.md](docs/sources.md).

## Run it

You need only Docker. Everything runs in the `mcr.microsoft.com/playwright` image; there's
nothing to install on your machine.

```bash
scripts/serve.sh                                # http://localhost:3038/tree/
scripts/test.sh                                 # unit + end-to-end tests (fixtures, no network)
scripts/tree-query.sh --filter 'f.who=companion&f.effect=life'   # a filter in the terminal
scripts/tree-query.sh Totem                     # keyword sweep on the live tree (CLI only)
```

More in [docs/how-to-run.md](docs/how-to-run.md).

## How it's built

- A static page with plain ES modules: no framework, no build step. A canvas draws all
  ~5k nodes. The same pure core (`tools/tree/facets.mjs`, `query.mjs`) drives the page and the CLI.
- The **knowledge base** is one JSON file, `tools/tree/kb/lines.json`: each of the 1,585
  stat-line templates with its *who* and *what*. Format: [docs/tools/tree-facets.md](docs/tools/tree-facets.md). The format is in [docs/tools/passive-tree-viewer.md](docs/tools/passive-tree-viewer.md).
- Work is tracked as tasks in [`tasks/`](tasks/). Project knowledge lives in [`docs/`](docs/).

## Disclaimer

A fan project, not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a
trademark of Grinding Gear Games. The analysis may be wrong or out of date after a patch.
Issues are welcome.
