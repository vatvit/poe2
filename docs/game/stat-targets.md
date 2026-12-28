---
title: Who a passive affects (stat targets)
description: The terms the passive tree uses for whom a stat affects (Minion, Companion, Reviving, Temporary, Allies, Offering, Totem), how they nest, and the tag counts in export 1.0.1.
---

# Who a passive affects (stat targets)

The tree marks the **target** of a stat with a keyword tag (`[Tag|Display]` in the
[export](passive-tree-data.md)). The same target appears under several words, so a search
for one word misses the others. Counts are stat lines in export 1.0.1 (`1a72b08`).

## How the targets nest

Allies contain Minions: **Companions**, other reviving minions and Temporary minions.
Totems are Allies but not Minions. On the filter page this is the "Who gets it" table:
minions › Companions / other reviving / Temporary, with totems and allies beside it
([stat effects](stat-effects.md#who-gets-it)). A generic "Minions …" line is tagged
`minions`, and the filter applies it to every kind.

Companions *do* revive and cost Spirit like other reviving minions. But for passives they
are the special kind (77 passives name them in export 1.0.1), while other reviving and
Temporary minions are mostly plain minions: only 24 passives (revive, Spirit) and 6
(Temporary limit, duration) tell them apart. That's why the map shows them as siblings,
and the viewer's "Which minions" table (the `who` entries in the same file, with their stat
words) shows the shared traits.

## How a passive's kinds are decided

These rules decide a stat line's `who` in the knowledge base (`tools/tree/kb/lines.json`).

- **The subject decides, not the words around it.** Read who the stat *acts on*:
  "**Minions** deal 10% increased Damage with Command Skills for each different type of
  Persistent Minion in your Presence" (At your Command) reaches **all** minions with a
  Command skill. "Persistent Minion" there only sets the size of the bonus, so it isn't a
  limit. Conditions, counters and triggers never narrow the target.
- **Each line has its own target.** "Minions have 10% increased maximum Life; Minions
  Revive 8% faster" is two lines: the life line reaches every minion, the revive line only
  reviving minions (Companions and others).
- **Only reviving minions:** revive speed or "when they Revive", and Spirit or reservation of
  minion skills. Reviving summons reserve Spirit, e.g. Skeletal Warrior "Reservation: 20
  Spirit" ([poe2db](https://poe2db.tw/us/Skeletal_Warrior)). Temporary ones have a cost and
  a Duration instead, e.g. Raise Zombie (Mana), Wardbound Minions (Ward)
  ([poe2db](https://poe2db.tw/us/Raise_Zombie), [poe2db](https://poe2db.tw/us/Wardbound_Minions)).
- **Undead minions only** (a minion type since 1.0.0: Skeletons, Zombies, Spectres, Raging
  Spirits, Unearth …): `reviving` + `temporary`, never `companion`.
- **Only Temporary minions:** "Temporary Minion" limits and Minion Duration.
- **A passive with no stats reaches no one.** That covers every "… Mastery" node
  ([passive tree data](passive-tree-data.md#node-art-sprite-sheets)); the filter page leaves
  them out.
- The knowledge-base check (`scripts/tree-query.sh --check`) enforces the generic rule: a
  generic "Minions …" line must have who `minions` (`GENERIC_MINION` in `tools/tree/facets.mjs`).

## Tags and counts (export 1.0.1)

| Target | Tag in the export | Stat lines |
|---|---|---|
| Allies | `Allies` | 27 |
| Minions | `Minion` | 191 |
| Reviving minions | `Reviving` + `Persistent` | 11 + 4 |
| Companions | `Companion` | 105 |
| Temporary minions | `TemporaryMinion` (Minion Duration has no tag) | 2 |
| Command (minion actions you trigger) | `Command` | 24 |
| Offerings (spikes made from a Skeleton, they buff minions) | `Offering` | 16 |
| Totems | `Totem` | 129 |

## Sources

- Allies: "Your allies include other players, Minions, and any other entity that fights
  alongside you and has its own stats. You do not count as your own Ally."
  ([poe2db Allies](https://poe2db.tw/us/Allies), [poe2wiki Minion](https://www.poe2wiki.net/wiki/Minion))
- Temporary minion: "a Minion that does not revive after it dies"
  ([poe2db](https://poe2db.tw/us/Temporary_Minion)); reviving minions:
  [poe2wiki Reviving Minions](https://www.poe2wiki.net/wiki/Reviving_Minions).
- Companion gems are tagged `Minion, Companion, Persistent` ([poe2db](https://poe2db.tw/us/Companion)).
- Offerings target a Skeleton minion to create an Offering Spike
  ([poe2wiki Offering](https://www.poe2wiki.net/wiki/Offering)). Whether an Offering itself
  counts as a minion or ally: unknown.
- Totems are not minions ([Game8](https://game8.co/games/Path-of-Exile-2/archives/492848)). A
  [forum report](https://www.pathofexile.com/forum/view-thread/3628934/page/7) (user
  testing, may be outdated) says some "Allies in your Presence" notables did not apply to them.
