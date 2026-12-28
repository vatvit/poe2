---
title: Stat effects — who gets a stat line and what it improves
description: The rules used to classify every passive stat line by "who gets it" and "what it improves" (the whole-tree view's knowledge base).
---

# Stat effects: who gets a line, and what it improves

This is how each stat line in `tools/tree/kb/lines.json` is classified. The knowledge base
drives the filter page (`/tree/`). Its format and filter rules are in
[facets](../tools/tree-facets.md).
It was classified on 2026-11-29 (export 0.5.5) and brought to export 1.0.1 (1a72b08) on
2026-12-28: 1,845 line templates, including the class-specific start nodes (`skillOverrides`).

## Who gets it

| Value | Lines |
|---|---|
| `you` (me) | Lines with no subject ("+10 to Strength", "20% increased Fire Damage") are yours. So are debuffs on enemies that you apply: they raise *your* damage. |
| `minions` | Generic "Minions …" lines: every minion. |
| › `companion` | "Companions …", "Your Companion …", Tamed Beasts, Wild Protector, Companion reservation. |
| (undead) | "Undead Minions …" and Archon of Undeath: `reviving` + `temporary`. Companions aren't Undead. |
| › `reviving` | Other reviving minions. Revive lines ("Minions Revive faster", "when they Revive") and minion-skill reservation get `companion` + `reviving`: Companions revive and reserve Spirit too. |
| › `temporary` | Temporary minions: "Temporary Minion" limits and Minion Duration. |
| `totems` | "Totems …", "Skills used by Totems …", "Ballista …". |
| `allies` | "Allies in your Presence …": other players. It also reaches minions and totems, so the line gets `minions`, `totems` and `allies`. |

**Who** = whose power the line raises, not who the line names. "Enemies you Curse take 10%
increased Damage" is `you`. Which minions a line reaches follows
[stat targets](stat-targets.md#how-a-passives-kinds-are-decided); a generic "Minions …" line
is `minions`, which the filter applies to every kind.

## What it improves

| Value | Covers | Doesn't cover |
|---|---|---|
| `melee` | Melee attacks and weapons (axe, mace, sword, dagger, flail, spear, quarterstaff), Strike and Slam skills, Aftershock. | |
| › `axe` `mace` `sword` `dagger` `flail` `spear` `quarterstaff` | Lines that name the weapon ("Damage with Maces", "Mace Slam Skills", "Attack Speed with Axes"): the weapon *instead of* `melee`, plus the other values (speed, crit …). | "Ruzhan, the Blazing Sword" is a skill. Two-handed / one-handed / dual-wield lines stay `melee`. |
| `ranged` | Projectiles, "fire an additional Projectile". | |
| › `bow` `crossbow` `grenade` | Lines that name them, as above. | "Energy Shield" is not a shield, and shields have no row. |
| (both) | Generic **Attack** lines and **accuracy** get `melee` *and* `ranged`. | |
| `spell` | Spell damage, cast speed, spell crit, Arcane Surge, invocations. | |
| `physical` | Physical damage, **armour break**, bleeding, impale. | |
| `elemental` | Fire, cold and lightning damage; damage gained as extra elemental; **penetration**; exposure; inflicting elemental ailments. | Your elemental **resistances**. |
| `chaos` | Chaos damage, poison, wither, lowering enemy chaos resistance. | Your chaos resistance. |
| `ailments` | **Inflicting** ailments: ignite, bleed, poison, shock, chill, freeze, electrocute (chance, magnitude, duration). | Avoiding them (that's `defence`). |
| `crit` | Your critical hit chance and damage bonus. | Crits against you (`defence`). |
| `speed` | Attack, cast and skill speed; Onslaught; cooldown recovery, warcry and mark use speed, trap throwing and totem placement speed. | Movement speed (`other`). |
| `damage` | Damage of any kind: "increased Damage", damage against certain enemies, Culling Strike. | |
| `defence` | Armour, evasion, energy shield, block, deflection, stun and ailment threshold, damage taken, **avoiding** ailments, crits, blind, slows and curses, enemy accuracy against you, blinding enemies, **charms** (mostly ailment immunity), Runic Ward, Guard, Nightguard, Stealth protection, Adaptation. | |
| `life` | Maximum life, regeneration, leech, recovery, life flasks, **Strength** (2 Life each). Flask lines that aren't life- or mana-specific get `life` + `mana`. | Conditions such as "while on Low Life" or "on Full Life": they don't give life. |
| `mana` | Maximum mana, regeneration, leech, **costs** and cost efficiency, mana flasks. | |
| `resistances` | Elemental and chaos resistances and maximum resistances, of you or of the line's subject. Only `resistances`, without the element. | Penetration and enemy resistance (offence: `elemental`/`chaos`). |
| `control` | Stopping or slowing enemies: stun and stun buildup, Daze, Pin, Immobilise, Hinder, Slow, Maim (also `melee`+`ranged`: it lowers enemy evasion), knockback, Crushing Blow, Jagged Ground, enemy Concentration. | Avoiding these on you (`defence`). |
| `rage` | Every line that names Rage: gaining it, maximum Rage, slower loss, bonuses per Rage. Always **added to** what the line improves (`melee`+`ranged`+`damage`, `defence`, …). | "No Rage effect", "+# to Rage cost" (`downside`). |
| `other` | Charges (they give nothing by themselves; skills consume them), Glory, Remnants, movement, area, duration, Spirit and reservation, slots, totem count. Attributes keep `other` beside what they grant. | A named mechanic with a known effect: see below. |
| `downside` | A line that makes its subject weaker: "reduced"/"less" of something good (Attack Speed, maximum Life, Spirit, Accuracy, Area, Poison duration you inflict), "increased" of something bad (Damage taken, Mana/Life Cost), negative resistances, "Lose …", "Cannot …" (Recover Life, use Charms, Dodge Roll). It has `downside` **only**, never the value it weakens. | "reduced Damage taken", "reduced Mana Cost", "reduced effect of Curses on you", "less Movement Speed Penalty", conversions of damage taken (`defence`). |

- A line can have several values: "Minions gain 10% of Physical Damage as Extra Damage" is
  `damage` + `physical`.
- **A defensive line** about an element, ailment or crit is `defence` only. It never gets the
  offensive value, so "fire" + "me" doesn't list fire-damage-taken lines.
- **Judge the mechanic, not its name (hidden effects).** A line that grants a buff, a skill
  or a resource is classified by what that thing does
  ([named mechanics](named-mechanics.md)): "chance to gain Archon of Undeath" is minion
  `damage`, "Grants Skill: Demon Form" is `spell` + `speed` + `damage`, "+10 to Strength" is
  `life` (2 Life per Strength), "Gain Tailwind" is `speed` + `defence`. A line that only
  makes something else of yours weaker is `downside` ("No Rage effect", "You have no
  Spirit", "Triple Attribute requirements").
- **Not for sale separately:** Ambushing, Boosted and Shade lines help Attacks, so they are
  `melee` + `ranged` (Shades: `melee`), like other Attack lines.
- **Word traps found while classifying** (keyword matching gets these wrong): "Aftershock"
  is not shock; "fire an additional Projectile" is not fire damage.
