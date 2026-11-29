---
title: Bleeding
description: How Bleeding is inflicted and how strong it is, which hits can cause it (spells too), and why your "on Hit" chance does not reach your minions.
---

# Bleeding

Source: [poe2db.tw — Bleeding](https://poe2db.tw/us/Bleeding) and
[Unearth](https://poe2db.tw/us/Unearth), read 2026-11-29, game 0.5.5.

- **What it is.** An ailment that deals Physical damage over time. It lasts **5 s** by
  default and bypasses Energy Shield. It deals **+100% damage** while the target moves or
  when the Bleeding is **Aggravated**.
- **Chance.** Damage does **not** add Bleeding chance (unlike Ignite/Shock/Freeze, whose
  chance grows with the hit's damage). Bleeding needs an explicit source of chance, such as
  "#% chance to inflict Bleeding on Hit".
- **Which hits.** Any **Hit** that deals Physical damage. That includes **spells**, not only
  attacks: the bone wand Sanguine Diviner (Bone Blast, a spell) rolls "25% chance to inflict
  Bleeding on Hit", and the spell Exsanguinate inflicts Bleeding. Lines that say "with
  Attacks" are limited to attacks; plain "on Hit" lines are not.
- **Magnitude.** Per second: **15%** of the hit's pre-mitigation **Physical** damage. Damage
  modifiers do not scale it afterwards; only "Magnitude of Bleeding" lines do. Effects that
  lower the enemy's mitigation (for example Shock) still raise the damage it takes.
- **Whose hits.** A line without a subject ("3% chance to inflict Bleeding on Hit") applies
  to **your** hits only. Minions' hits need a "Minions …" line (see
  [stat-targets.md](stat-targets.md)).

## Example: Unearth (Russian client: «Эксгумация»)

Unearth is a Spell (Minion, AoE, Physical, Duration). Its bone spikes **hit** for
Physical damage (gem level 16: 69–104), so a "chance to inflict Bleeding on Hit" line can
trigger on them. The Bone Constructs it raises are minions: their hits do not use your
"on Hit" chance.

At 3% chance the result is small. A level-16 spike averages about 86 Physical damage, so a
bleed deals about 13 per second (about 26 per second while the target moves) for 5 s.
