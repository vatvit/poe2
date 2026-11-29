---
title: Stat effects — who gets a stat line and what it improves
description: The rules used to classify every passive stat line by "who gets it" and "what it improves" (the whole-tree view's knowledge base).
---

# Stat effects: who gets a line, and what it improves

This is how each stat line in `tools/tree/kb/lines.json` is classified. The knowledge base
drives the whole-tree view (`?answer=build`). Its format and filter rules are in
[facets](../tools/tree-facets.md#whole-tree-knowledge-base-stat-lines-poe2-011--poe2-012).
It was classified on 2026-11-29 against export 0.5.5 (bd87e65): 1,585 line templates.

## Who gets it

| Value | Lines |
|---|---|
| `you` (me) | Lines with no subject ("+10 to Strength", "20% increased Fire Damage") are yours. So are debuffs on enemies that you apply: they raise *your* damage. |
| `minions` | "Minions …", "Companions …", "Your Companion …". Which minions a line reaches is in [stat targets](stat-targets.md); this facet doesn't split them. |
| `totems` | "Totems …", "Skills used by Totems …", "Ballista …". |
| `allies` | "Allies in your Presence …": other players. It also reaches minions and totems, so the line gets all three. |

**Who** = whose power the line raises, not who the line names. "Enemies you Curse take 10%
increased Damage" is `you`.

## What it improves

| Value | Covers | Doesn't cover |
|---|---|---|
| `melee` | Melee attacks and weapons (axe, mace, sword, dagger, flail, spear, quarterstaff), Strike and Slam skills, Aftershock. | |
| `ranged` | Projectiles, bows, crossbows, grenades, "fire an additional Projectile". | |
| (both) | Generic **Attack** lines and **accuracy** get `melee` *and* `ranged`. | |
| `spell` | Spell damage, cast speed, spell crit, Arcane Surge, invocations. | |
| `physical` | Physical damage, **armour break**, bleeding, impale. | |
| `elemental` | Fire, cold and lightning damage; damage gained as extra elemental; **penetration**; exposure; inflicting elemental ailments. | Your elemental **resistances**. |
| `chaos` | Chaos damage, poison, wither, lowering enemy chaos resistance. | Your chaos resistance. |
| `ailments` | **Inflicting** ailments: ignite, bleed, poison, shock, chill, freeze, electrocute (chance, magnitude, duration). | Avoiding them (that's `defence`). |
| `crit` | Your critical hit chance and damage bonus. | Crits against you (`defence`). |
| `speed` | Attack, cast and skill speed; Onslaught. | Movement speed (`other`). |
| `damage` | Damage of any kind: "increased Damage", damage against certain enemies, Culling Strike. | |
| `defence` | Armour, evasion, energy shield, block, deflection, stun and ailment threshold, damage taken, **avoiding** ailments and crits, enemy accuracy against you, blinding enemies. | |
| `life` | Maximum life, regeneration, leech, recovery, life flasks. | Conditions such as "while on Low Life" or "on Full Life": they don't give life. |
| `mana` | Maximum mana, regeneration, leech, **costs** and cost efficiency, mana flasks. | |
| `resistances` | Elemental and chaos resistances and maximum resistances, of you or of the line's subject. Only `resistances`, without the element. | Penetration and enemy resistance (offence: `elemental`/`chaos`). |
| `other` | Attributes, charges, flasks and charms (not life/mana), movement, area, duration, Spirit, skills granted, totem count, maiming enemies. Hidden by default. | |

- A line can have several values: "Minions gain 10% of Physical Damage as Extra Damage" is
  `damage` + `physical`.
- **A defensive line** about an element, ailment or crit is `defence` only. It never gets the
  offensive value, so "fire" + "me" doesn't list fire-damage-taken lines.
- **Word traps found while classifying** (keyword matching gets these wrong): "Aftershock"
  is not shock; "fire an additional Projectile" is not fire damage.
