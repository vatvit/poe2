---
title: Companions
description: How Companions work and an analysed map of which passives really help them, which help you, and which are traps.
---

# Companions

Applies to export 0.5.5 (`bd87e65`) and game 0.5.5h. Analysed 2026-11-28.

## Rules that decide what applies

- **A Companion is a persistent, reviving Minion.** poe2db (data extracted from the client)
  tags every Companion gem `Minion, Companion, Persistent`
  ([poe2db Companion](https://poe2db.tw/us/Companion)). So **generic "Minions …" stats
  apply to it**, except where a stat names another minion kind (Temporary, Undead…) or a
  mechanic a Companion doesn't have (Minion Duration).
- **Minion is not a synonym for Companion.** Every Companion is a Minion, but most Minions
  (Skeletons, Zombies, summoned Temporary Minions) are not Companions. So "Minions …" stats
  reach your Companion, but "Companion …" stats don't reach other minions.
- **Temporary Minion stats never reach a Companion.** poe2db: "A Temporary Minion is a
  Minion that does not revive after it dies" ([poe2db](https://poe2db.tw/us/Temporary_Minion)).
  Companions are Persistent and Reviving, so "Temporary Minion Skills have +2 to Limit"
  (Known by All, Expendable Army) does nothing for them.
- **Minions are Allies** (confirmed: [poe2db Allies](https://poe2db.tw/us/Allies)). So
  "Allies in your Presence …" stats apply to your Companion **while it's in your Presence**.
  All the target terms and how they nest: [stat targets](stat-targets.md).
- **Command skills:** some Companions have a Command action (e.g. Azmerian Wolf "Eternal
  Hunt on Command", Mist Raven "dive… when Commanded"). "Command Skill" stats only help a
  Companion that has one.
- **Companions cost Spirit** (Persistent, reserved). Spirit and reservation efficiency decide
  how many Companions and auras you can run, so they're enablers, not buffs.
- **Wild Protector** (Spirit Walker ascendancy) grants a Bear Spirit Companion that
  **doesn't count toward the Companion limit**. Its node only says "Grants Skill", so a
  keyword search misses it.

## The analysis: seven categories

Node names are from the export. The ×N after a small node means N identical copies on the tree.

### 1. Buffs your Companion directly
- **Notables:**
  - Unspoken Bond: +30% chaos and all elemental resistances.
  - Trusted Partner: +20% life.
  - Nourishing Ally: +20% life.
  - Sturdy Ally: gains your Strength.
  - Sic 'Em: +60% damage vs Immobilised.
  - Thirsting Ally: leeches when you leech.
  - Nurturing Guardian: your flask life also applies to it.
  - The Bond family (Ape, Cat, Mamba, Owl, Viper, Wolf): each gives you a small effect
    and gives the Companion AoE, speed, extra chaos/cold, poison or Onslaught.
- **Spirit Walker ascendancy:**
  - The Catha's Balance: +60% of your weapon damage as added attack damage. The
    strongest single damage node.
  - Idolatry: +10% damage per Idol.
  - Companion Life and Area.
  - Shared Companion Damage.
  - Wild Protector: an extra Bear Companion.
  - Sacred Unity: buffs the Bear.
  - Rallying Form: Onslaught while you're Shapeshifted. It's in the Druid/Shaman area.
- **Small nodes:**
  - Companion Damage ×6, Companion Attack Speed, Companion Resistance and Life.
  - Mixed nodes whose Companion half helps: "…and Companion Damage/Life/AoE/Movement".

### 2. Generic Minion buffs, which apply to your Companion
- **Damage:** Comradery (30%), Bringer of Order (20%), Emboldening Lead (30% if you hit
  recently), Deadly Swarm, Necrotic Touch / Grip of Evil (crit), Entropic Incarnation
  (chaos), Splintering Force (armour break), Commanding Rage (with Rage), plus about 30
  small "Minion Damage" nodes.
- **Defence:** Dead can Dance, Holy Protector, Necrotised Flesh (+40% life), Vile Mending
  (regen), Living Death / Crystalline Flesh / Silent Guardian (resists), Left Hand of
  Darkness (PDR, chaos res), Fleshcrafting (ES), Regenerative Flesh (recoup).
- **Speed and utility:** Relentless Fallen, Among the Hordes (movement), Growing Swarm /
  Right Hand of Darkness (AoE).
- **Reviving:**
  - Restless Dead, Gravedigger, Minion Revive Speed.
  - **Lifelong Friend: 35% faster revive, only if every minion you have is a Companion.**
    A pure Companion build's revive node.
  - Lord of the Squall: Elemental Archon on revive.
- **Keystone:** Necromantic Talisman. Your amulet's bonuses go to your minions instead of
  you. Strong for the Companion, and you pay for it.
- **Command-only** (needs a Companion with a Command skill): Command Skill Damage/Cooldown,
  Mentorship (+100% command damage but −15% minion speed), At your Command / Friend to Many
  (scale with *different persistent minion types*, so 2 Companions via Trusted Kinship count),
  Archon of Undeath (25% more minion damage on Command use), Puppet Master ×7 (minion speed and
  Command damage, [poe2db](https://poe2db.tw/us/Puppet_Master)).

### 3. Ally-in-Presence buffs, which apply to your Companion while it's in your Presence
- **Damage:**
  - Warlord Leader: allies deal +40% damage, plus +40% Presence AoE.
  - Watch How I Do It: allies get 25% of your weapon damage as added attack damage.
  - Ally Damage / Ally Attack Damage (small nodes).
  - Bonded Precision (crit).
  - Presence Present (accuracy).
- **Speed:** Mass Hysteria, Ally Attack and Cast Speed.
- **Aura magnitude** (Aura Effect ×7, Aura Magnitude ×2, Bolstering Presence): your auras
  also buff allies in your Presence, so the Companion gets a share. Needs an aura.
- **Sustain:** Give Up Your Essence, Mass Rejuvenation (they regenerate *your* life %).
  Necromantic Conduit (Unholy Might, costs mana).
- **Niche:**
  - Conduit: charges go to allies *instead of* you.
  - Bringer of Flame / Rupture the Soul: their hits and kills count.

### 4. Enablers: more Companions, cheaper Companions, more uptime
- **Trusted Kinship** (keystone): two Companions of different types, 30% more Companion
  reservation efficiency. It's the build-defining node.
- **Reservation:** Easy Going (25%), Companion Reservation ×2, Lord of Horrors and The
  Soul Meridian (minion skills), Idolatry (per Idol).
- **Spirit:** Spirit nodes, Tribute to Utula, Sacred Flow, Lead me through Grace,
  Beidat's Will, Profane Commander.
- **The Natural Order** (Spirit Walker): a Unique Tamed Beast as a Companion.
- **A Solid Plan:** Persistent Buffs reserve 50% less. Rhoa Mount is a Persistent Buff
  Companion, so it's likely cheaper (check in game).
- **Presence Area of Effect** (about 20 nodes, incl. Lead by Example): keeps the Companion inside your Presence.
  That keeps categories 3 and 5 active.

### 5. Benefits YOU for having a Companion (not a Companion buff)
- "…while your Companion is in your Presence": Damage ×4 + mixed, Attack Speed ×2,
  Defences ×9 (mixed with Companion life), Life Recovery (Nourishing Ally),
  Captivating Companionship (+20% defences, Companion takes 5% of hits).
- **Inspiring Ally: increases to *Companion* damage also apply to you.** All of category
  1's damage counts twice, which makes it the key link for a hybrid "you + pet" build.
- Hunting Companion (culling vs Beasts), Pack Encouragement (+5% attack damage per minion),
  Licking Wounds (regen per minion), "Attack Damage with Ally" (needs any ally present),
  Unstable Bond (Volatility when your Companion is killed).

### 6. Traps: anti-synergy for a Companion build
- **Lone Warrior:** your auras stop affecting allies, so your Companion loses them.
- **Embrace the Darkness:** you have *no Spirit*, so you can't keep a Companion.
- **Lord of the Wilds:** 50% less Spirit.
- **Ritualist "Reduced Spirit":** −25% Spirit.
- **Gigantic Following:** −25% minion reservation efficiency.
- **Self Sacrificing:** −20% Spirit reservation efficiency (but +40% minion efficiency,
  so check the net).
- **Presence-shrinking nodes:** Warlord Berserker −40%, All For One −20%, "Area and
  Presence" −15%, "Presence Area" −25%. They cut the uptime of categories 3 and 5.
- **Mentorship:** −15% minion speed if your Companion has no Command skill.

### 7. Look related but don't affect Companions
- Minion Duration and Temporary Minion limits (Expendable Army, Known by All). Companions
  are Persistent and Reviving (rules above).
- Dominion: Archon buffs on you; it halves Archon of Undeath, a mild anti-synergy.
- Totem nodes (Ancestral Bond, Spirit Bond, Answered Call).
- "Spirit of the Bear/Wolf/Wyvern" and "…Beast" shapeshift nodes.
- Hunter / "Ailments on Beasts". These are about *enemy* Beasts.
- Herald, Meta and Banner reservation or effects.
- "Enemies in your Presence" debuffs.
- Ancestrally Boosted nodes.
- Empowering Remains: triggers on a minion death but buffs your spells.

## The answer on the tree

The per-node classification lives in the answer file `tools/tree/answers/minions.json`,
which covers Companions, other reviving minions and Temporary minions (which kinds each
passive reaches: [stat targets](stat-targets.md)). View it at
<http://localhost:3038/tree/?answer=minions>; for a Companion-only view untick the other
rows of "Which minions". This doc holds the Companion rules and key nodes; the answer file holds
the full membership.

For comparison, a plain keyword search finds 85 Companion, 154 Minion and 24 Allies
matches. It mixes the categories above and misses Wild Protector, Sacred Unity and the
category 4 enablers.
