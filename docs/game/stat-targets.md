---
title: Who a passive affects (stat targets)
description: The terms the passive tree uses for whom a stat affects (Minion, Companion, Reviving, Temporary, Allies, Offering, Totem), how they nest, and the tag counts in export 0.5.5.
---

# Who a passive affects (stat targets)

The tree marks the **target** of a stat with a keyword tag (`[Tag|Display]` in the
[export](passive-tree-data.md)). The same target appears under several words, so a search
for one word misses the others. Counts are stat lines in export 0.5.5 (`bd87e65`).

## How the targets nest

```
Allies (anything fighting alongside you with its own stats)
├── other players
├── Totems ............ not Minions; whether "Allies in your Presence" reaches them is disputed
└── Minions
    ├── Reviving minions (= "Persistent" minions)   revive after death
    │   ├── Companions  (Wolf, Raven, Bear Spirit, Tamed Beast, Rhoa, …)
    │   └── other reviving minions (Zombies, Skeletons, …)
    └── Temporary minions   do not revive; have a Duration
```

| Target | Words used in stats (tag) | Stat lines | Reaches a Companion? |
|---|---|---|---|
| Allies | "Allies", "Ally", "Allied" (`Allies`) | 30 | Yes, while it's in your Presence |
| Minions | "Minion", "Minions" (`Minion`) | 192 | Yes |
| Reviving minions | "Revive", "Revived", "Reviving" (`Reviving`); "Persistent" (`Persistent`) | 8 + 4 | Yes |
| Companions | "Companion", "Companions" (`Companion`) | 103 | Yes |
| Temporary minions | "Temporary Minion" (`TemporaryMinion`); also "Minion Duration" (no tag) | 2 (+ Duration nodes) | No |
| Command | "Command Skills" (`Command`): minion actions you trigger | 24 | Only a Companion with a Command skill |
| Offerings | "Offering" (`Offering`): spikes made from a Skeleton, they buff minions | 16 | Only through the Offering's buff |
| Totems | "Totem" (`Totem`) | 93 | No |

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
