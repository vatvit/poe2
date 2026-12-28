---
title: Named mechanics — what a buff, debuff or resource actually gives
description: The real effect behind the named mechanics on the passive tree (charges, Rage, Tailwind, Intimidate …), checked on poe2db, and how each is classified.
---

# Named mechanics

Many passive lines name a mechanic instead of a stat ("Gain Tailwind on Skill use"). Their
effect is hidden behind the name, so they are classified by what the mechanic does
([stat effects](stat-effects.md)). Checked on poe2db ([Keywords](https://poe2db.tw/us/Keywords)
and each skill's page) on 2026-12-28 for 1.0.1. Archon buffs: [archon buffs](archon-buffs.md).

| Mechanic | What it gives | Classified as |
|---|---|---|
| Power / Frenzy / Endurance Charge | **Nothing by itself** (max 3, 15 s). Skills consume them for their own bonus. | `other` |
| Rage | 1% more Attack damage per Rage (max 30); decays after 4 s. | `melee` `ranged` `damage` |
| Glory | Resource that powerful skills (Banners, Apocalypse, Archon of Chayula) spend. | `other` |
| Puppet Master (Tactician) | Up to 5 stacks: 10% skill speed and 10% minion damage; minions 3% skill speed. | `you`+`minions`: `speed` `damage` |
| Tailwind | Up to 10 stacks: 2% skill speed, 10% evasion, 1% movement, 1% less from Deflected Hits each; lost when Hit. | `speed` `defence` |
| Arcane Surge | 15% cast speed, 20% more mana regeneration, 8 s. | `spell` `speed` `mana` |
| Unholy Might | 30% of damage as extra Chaos. | `chaos` `damage` |
| Combo | Built by strikes, spent by combo finishers. | `melee` `damage` |
| Jade | Stacks of physical damage reduction; Encase in Jade turns them into Guard. | `defence` |
| Vivid Wisp | Spent by your next Attack: a shocking Stag per Wisp (Vivid Stampede). | `melee` `ranged` `elemental` `ailments` `damage` |
| Owl Feather | Spent on Dodge Roll: +2 projectiles for the next Projectile skill. | `ranged` `damage` |
| Daze | Enemy takes 50% more stun buildup. | `control` |
| Intimidate | Enemy takes 10% increased damage and deals 10% reduced damage. | `damage` `defence` |
| Maim | Enemy: 30% slower, 15% less evasion. | `melee` `ranged` `control` |
| Hinder, Slow, Jagged Ground | Enemy moves slower. | `control` |
| Pin, Immobilise, Crushing Blow, Stun | Enemy can't move or act (Crushing Blow = Heavy Stun when Primed). | `control` |
| Parried | Enemy takes 50% more Attack damage for 2 s. | `melee` `ranged` `damage` |
| Mountain's Teachings | Attacks deal 15% more damage; less damage from small hits; more Stun Threshold. | `melee` `ranged` `damage` `defence` |
| Marks | A debuff you can activate, e.g. more crit damage taken. | `damage` `crit` |
| Curses | Debuffs on enemies, mostly more damage taken or weaker hits. | `damage` `defence` |
| Offerings | Spikes made from your Skeletons that buff (Pain: damage/speed, Bone: block). | `you`+`minions`: `damage` `speed` `defence` |
| Banners | An aura that buffs you and allies. | allies: `damage` `defence` |
| Embankment Auras (totems) | Totem auras: skill speed, crit chance. | allies: `speed` `crit` |
| Incision | Each stack: 10% chance to Bleed on Hit. | `physical` `ailments` |
| Demonflame | Spell damage per stack in Demon Form, costs Life. | `spell` `damage` |
| Darkness | **Changed in 1.0.0** (was a pool taken before Life): Ambushing Attacks spend it for 2% more damage each (max 30). Fights Rage for space. | `melee` `ranged` `damage` |
| Nightguard (Embrace the Night) | A pool reserved instead of losing Life or Energy Shield. | `defence` |
| Adaptation | Elemental damage reduction stacks. | `defence` |
| Withered | 5% increased Damage over Time taken, up to 10 times. Any damage over time since 1.0.0, not only Chaos. | `chaos` `damage` |
| Impale | Stores 30% of the hit's Physical damage; your Attack hits Extract it. Max 20 (60 before 1.0.0). | `physical` `melee` `ranged` |
| Decay | Does nothing alone; some Chaos skills remove it to deal more. | `chaos` |
| Stealth, Ambushing | Enemies lose track of you; the Attack that breaks it is an Ambush. | Stealth: by line; Ambush: `melee` `ranged` |
| Shades | Clones that draw enemies and Echo your melee Ambushes at half damage. Limit 3, 6 s. | `melee` `damage` `defence` |
| Ready Stance (Readied) | A held Sword stance; Sword skills are stronger from it. | by line |
| Buried Blades | Blades that erupt from the ground and stay; lightning charges them. | `melee` `damage` |
| Fragments | Triggered Projectiles that Detonate in an area. | `ranged` `damage` |
| Boosted (Ancestrally, Vampirically …) | Empowers the skill, e.g. Vampiric: 30% more Physical damage and Leech. | `melee` `ranged` |
| Runic Ward, Guard, Shadowcloak | Absorb damage or lower Physical hits taken. | `defence` |
| Valour (Knight) | 1% more Armour and Evasion each (max 40); blocks Rage and Darkness. | `defence` |
| Champion of Sarn / Theopolis | 10% Skill Speed + 30% Evasion / faster Bleeding + 30% Armour. | `speed` / `physical` `ailments`, plus `defence` |
| Satiated | Up to 10: 2% of damage as extra Physical, 1% maximum Life each. | `physical` `damage` `life` |
| Defiler | 10% more Physical Spell damage; some skills spend it. | `spell` `physical` |
| Reaper's Touch | Spent on hits for a sure Culling Strike on Normal and Magic enemies. | `damage` |
| Surpassing chance | Can go over 100%: each full 100% is one sure extra time. | the line's own effect |
| Sands of Time | Cycles between skill speed and area. | `speed` |
| Unravelling | Chaos damage counts toward Freeze, Ignite or Shock. | `chaos` `ailments` `elemental` |
| Flames of Chayula | Red: Life; Blue: Mana; Purple: extra Chaos damage. | `life` / `mana` / `chaos` `damage` |
| Strength / Dexterity / Intelligence | +2 Life / +6 Accuracy / +2 Mana each. | `life` / `melee` `ranged` / `mana`, plus `other` |

**Granted skills** ("Grants Skill: …") are classified by the skill: its damage type and
delivery, or the stats it buffs. Kelari, Navira and Ruzhan are djinn **minions** you Command;
Mirage Deadeye, Hollow Form and Void Illusion are copies of you (`you`); Ancestral Spirits
die with their totem (`temporary`). Unsure numbers (Demonflame per stack, Jade per stack,
Flames of Chayula values) vary between sources and patches.

**Not re-checked for 1.0.1** (no poe2db keyword entry): Vivid Wisp, Owl Feather, Demonflame,
Embankment Auras, the single Offerings and Marks.
