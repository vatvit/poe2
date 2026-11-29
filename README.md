# PoE2 passive tree: questions answered on the tree

An experiment in using Claude to talk about **Path of Exile 2** and to build small
helper tools for it.

The first tool is a **passive tree viewer that answers build questions**. It doesn't just
search for a keyword. Each passive is analysed by game mechanics, and the result is shown
on the full official tree: one colour per role, a reason on every node, and filters for
your build.

![Minion build answer on the passive tree](docs/assets/answer-minions.png)

## The first answer: which passives help a minion build?

<http://localhost:3038/tree/?answer=minions>, once you run it locally (see below).

- **Colour = what the passive does:** it buffs your minions, buffs them while they're near
  you, enables them (Spirit, reservation, extra Companions, Presence size), rewards *you*
  for having them, or is a **trap** for a minion build. Look-alikes (totems, shapeshift,
  enemy Beasts) are listed but hidden.
- **Two legend-filter tables** ([facets](docs/tools/tree-facets.md)): "Which minions" a
  passive reaches (every minion / Companions only / Companions + other reviving / Temporary
  only, with the stat words that signal each) and "What it does". Tick rows to filter, pick
  which table **colours the tree** (one colour per passive), hover a row to mark its
  passives. E.g. Known by All (+2 Temporary minions) is in "Temporary only".
- Each listed passive shows a swatch per table and what it needs ("a Command skill", "in
  your Presence", "all your minions are Companions").

Why a keyword search isn't enough: searching "Companion" finds 85 passives, but misses
Wild Protector (an extra Bear Companion; its text only says "Grants Skill"), Spirit and
Presence enablers, and every generic "Minion" or "Allies in your Presence" stat that
also reaches your Companion. The rules behind the classification are in
[docs/game/stat-targets.md](docs/game/stat-targets.md) and
[docs/game/companions.md](docs/game/companions.md).

## The second answer: what does each passive improve, and for whom?

<http://localhost:3038/tree/?answer=build>: the whole tree, from a knowledge base of every
stat line (1,585 of them). Two tables: **who gets it** (me, minions, totems, allies) and
**what it improves** (melee, ranged, spells, physical, fire/cold/lightning, chaos, ailments,
crits, speed, defence, life, mana, resistances …). Tick "minions" + "defence" to see the
passives that make your minions tankier. A passive matches only if one of its lines does
both. Rules: [docs/game/stat-effects.md](docs/game/stat-effects.md).

## Data

The tree comes **live** from Grinding Gear Games' official export,
[grindinggear/poe2-skilltree-export](https://github.com/grindinggear/poe2-skilltree-export).
Nothing is copied into this repo. Each answer pins the export version its node ids were
checked against (currently 0.5.5). Mechanics are cross-checked with
[poe2db.tw](https://poe2db.tw) and [poe2wiki.net](https://www.poe2wiki.net); see
[docs/sources.md](docs/sources.md).

## Run it

You need only Docker. Everything runs in the `mcr.microsoft.com/playwright` image; there's
nothing to install on your machine.

```bash
scripts/serve.sh                                # http://localhost:3038/tree/?answer=minions
scripts/test.sh                                 # unit + end-to-end tests (fixtures, no network)
scripts/tree-query.sh --answer minions --by verdict      # the same answer in the terminal
scripts/tree-query.sh Totem                     # keyword sweep on the live tree (CLI only)
```

More in [docs/how-to-run.md](docs/how-to-run.md).

## How it's built

- A static page with plain ES modules: no framework, no build step. A canvas draws all
  ~5k nodes. The same pure core (`tools/tree/query.mjs`) drives the page and the CLI.
- An **answer** is a JSON file in `tools/tree/answers/`: facets, reasons and conditions, or
  a view on the stat-line knowledge base (`tools/tree/kb/`). The format is in [docs/tools/passive-tree-viewer.md](docs/tools/passive-tree-viewer.md).
- Work is tracked as tasks in [`tasks/`](tasks/). Project knowledge lives in [`docs/`](docs/).

## Disclaimer

A fan project, not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a
trademark of Grinding Gear Games. The analysis may be wrong or out of date after a patch.
Issues are welcome.
