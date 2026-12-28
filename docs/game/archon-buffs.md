---
title: Archon buffs
description: What Archon buffs are, what Archon of Undeath gives, and the tree lines that change Archon buffs.
---

# Archon buffs

An **Archon buff** is a short buff you gain from a trigger (a passive's chance, a skill). The
passive tree has lines that affect every Archon buff ("Archon Buffs also grant …",
"increased effect of Archon Buffs on you", "Immune to Shock while affected by an Archon
Buff"). The lines "Archon recovery period expires faster" and "no recovery period after you
lose one" show that after an Archon buff ends there is a **recovery period** before you can gain
one again. Export 1.0.1 has 38 stat lines about Archons.

## Archon of Undeath

- **Source:** the notable **Archon of Undeath** (id 26926): "15% chance to gain Archon of
  Undeath when you use a Command skill". It can also be anointed.
- **Duration:** 10 seconds.
- **Effect** ([poe2db](https://poe2db.tw/us/Archon_of_Undeath), checked 2026-12-28, game 1.0.1):
  - 25% more **Undead** Minion Damage (all minions before 1.0.0);
  - 100% increased Cooldown Recovery Rate for **Undead** Minion Command Skills (200% more before 1.0.0);
  - Temporary Minion Skills have 100% more Limit of Minions summoned;
  - when you gain it, all your Persistent Undead Minions are revived.
- **Undead only (since 1.0.0).** Undead minions are Raise Zombie, Raging Spirits, Soul Crystal, the
  Skeletons, Summon Spectre and Unearth ([1.0.0 patch notes](https://pathofexile2.com/community/post/683)). A Companion gets nothing from it.
- **For the filter:** the buff sits on you but raises your minions' power. Undead minions are
  reviving or temporary, never Companions, so its line is `who: reviving, temporary`,
  `effect: damage` ([stat effects](stat-effects.md)). The Command skill cooldown makes it feed
  itself: a faster Command skill means more 15% rolls.
- **Dominion** (keystone): 66% less effect of Archon Buffs on you, but no recovery period.
