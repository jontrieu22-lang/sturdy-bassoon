# Research: breakthroughs and improvements

40 technologies: 30 breakthroughs (six per discipline) and 10 cheaper, finite improvements. The authoritative catalog is in src/research.ts.

## Research cycle

Three eligible cards are drawn without replacement on completion. Previous discoveries, direct follow-ups, Scholar priority and recovered facilities weight the next draw. Skipped cards can return. Agriculture stays available until researched; Ironsides is an extra guaranteed choice from turn 10. Save one non-Agriculture card for 10 gold to retain it across draws; the Scholar leaves it for manual selection.

Research costs time in points, with no upfront knowledge or gold payment. Each turn contributes knowledge production; stored knowledge remains available for operations. Scholar delegation increases progress by 25%; personal Scholar focus reduces the target by 5%. Data caches contribute bonus points without wasting surplus. Cancellation loses progress and keeps the current cards and random seed. Extraction refinements share the research team.

Breakthroughs introduce capabilities. Improvements refine an unlocked specialty at lower point costs and occupy the same choice pool. They are finite upgrades, not infinite percentage stacking. Examples: Field Artillery (140) → Ammunition I (60) → Counter-battery Optics (110), or Deployment Drills (70). Organized Militia → Laser Musket I (50) → II (90). Discovery tags encourage these continuations without locking out other disciplines.

## Full catalog

### Industry

| Technology | Type | Prerequisites | Points | Effect |
| --- | --- | --- | ---: | --- |
| Agriculture | Breakthrough | None | 40 | Build farmland at Ironhaven; +15 food/turn. |
| Metallurgy | Breakthrough | None | 80 | Salvage materials from knowledge; +12 materials/turn. |
| Steam Power | Breakthrough | Metallurgy | 140 | Build the Market and improve factory output by 5 materials per factory. |
| Mass Production | Breakthrough | Steam Power | 240 | Add a fifth project crew, unlock military works and gain 25 materials/turn. |
| Modular Fabrication | Breakthrough | Metallurgy | 180 | Standardized equipment: replacements cost 25% fewer materials; refit replaces up to two casualties for 20 materials plus manpower and food. |
| Industrial Automation | Breakthrough | Mass Production + Computing | 480 | Each staffed capital Workshop slot adds 2 production; convert materials into food; +30 gold/turn. |
| Factory Efficiency I | Improvement | Steam Power | 60 | Each factory produces 5 additional materials per turn. |

### Military

| Technology | Type | Prerequisites | Points | Effect |
| --- | --- | --- | ---: | --- |
| Organized Militia | Breakthrough | None | 40 | Split existing companies into independent formations. |
| Professional Armies | Breakthrough | Organized Militia | 80 | Assign a veteran Marshal to a company (+20% strength). |
| Field Artillery | Breakthrough | Organized Militia + Metallurgy | 140 | Recruit Arc artillery units with indirect fire. |
| Combined Arms | Breakthrough | Professional Armies | 200 | Coordinated advance: restore 1 AP to units beside a different friendly unit type, once per battle. |
| Siegecraft | Breakthrough | Field Artillery | 260 | A selected Sapper or artillery unit spends 2 AP to breach a chosen wall within 3 tiles, once per battle. |
| Field Medicine | Breakthrough | Organized Militia | 100 | Heal surviving wounded veterans twice as quickly at friendly settlements. |
| Laser Musket Improvement I | Improvement | Organized Militia | 50 | Laser musketeers gain +1 attack power. |
| Laser Musket Improvement II | Improvement | Laser Musket Improvement I | 90 | Laser musketeers ignore the long-range damage penalty. |
| Artillery Ammunition I | Improvement | Field Artillery | 60 | Arc artillery gains +1 attack power. |
| Artillery Deployment Drills | Improvement | Field Artillery | 70 | Arc artillery gains 1 tactical movement tile per AP. |
| Counter-battery Optics | Improvement | Artillery Ammunition I | 110 | Arc artillery deals +2 damage against enemy artillery. |
| Trauma Care | Improvement | Field Medicine | 60 | Friendly settlements heal 1 extra HP per surviving troop each turn. |

### Civilization

| Technology | Type | Prerequisites | Points | Effect |
| --- | --- | --- | ---: | --- |
| Township Charters | Breakthrough | None | 40 | Upgrade claimed villages to build and train units. |
| Road Networks | Breakthrough | Township Charters | 90 | Connect towns by road for +25% local output. |
| Commerce | Breakthrough | Road Networks + Steam Power | 180 | Unlock industrial town training bonuses and sell 40 materials for 25 gold. |
| Civil Service | Breakthrough | Township Charters + Mathematics | 120 | Assign specialized Growth, Construction or Discovery focuses to towns. |
| Frontier Charters | Breakthrough | Road Networks | 180 | Build checkpoints within five hexes of an established settlement. |
| Relief Logistics | Breakthrough | Civil Service + Agriculture | 240 | Sponsor 20 new residents for 80 food, once per turn. |

### Engineering

| Technology | Type | Prerequisites | Points | Effect |
| --- | --- | --- | ---: | --- |
| Mechanical Cavalry | Breakthrough | None | 60 | Recruit Iron Couriers: mobile mechanical cavalry. |
| Ironsides | Breakthrough | Guaranteed turn 10 | 120 | Fit heavy armor: absorb 1 incoming damage, with slower movement. |
| All-terrain Drives | Breakthrough | Mechanical Cavalry | 120 | Companies cross ridges for 1 movement instead of 2. |
| Logistics Engines | Breakthrough | Mechanical Cavalry + Road Networks | 160 | Increase strategic march speed across all companies. |
| Mobile Bridges | Breakthrough | All-terrain Drives + Metallurgy | 240 | Pioneers and companies can cross water. |
| Armored Walkers | Breakthrough | Ironsides + Electricity | 480 | Walker chassis: absorb 2 incoming damage, normal tactical stride, heavy strategic pace and extra field supply cost. Refit costs 100 materials. |
| Cavalry Drive Tuning | Improvement | Mechanical Cavalry | 50 | Couriers gain 1 tactical movement tile per AP. |
| Sapper Fortification Training | Improvement | Organized Militia | 60 | Sappers build full cover in one action. |
| Composite Armor Linings | Improvement | Ironsides | 70 | Armored companies gain 1 additional damage absorption; total armor capped at 3. |

### Lost Technology

| Technology | Type | Prerequisites | Points | Effect |
| --- | --- | --- | ---: | --- |
| Mathematics | Breakthrough | None | 40 | Restart reclaimed laboratories; +8 knowledge/turn. |
| Chemistry | Breakthrough | Mathematics + Agriculture | 100 | Synthesize 50 food from 30 knowledge; +15 food/turn. |
| Electricity | Breakthrough | Mathematics + Steam Power | 180 | +40 power capacity; opens powered walker development. |
| Computing | Breakthrough | Mathematics | 240 | Survey a radius of five around the Pioneer for 30 knowledge; +20 knowledge/turn. |
| Autonomous Machinery | Breakthrough | Computing + Mass Production | 400 | Automated military works gain 2 training points; unmanned logistics halves field transport costs. |
| Recovered AI | Breakthrough | Autonomous Machinery + Electricity | 800 | Restore a selected friendly unit to full AP once per battle, without refreshing attacks; +40 gold/turn. |

## Combat rules and costs

- Ironsides absorb 1 incoming damage and slow movement. Walkers replace that equipment with 2 absorption, normal tactical stride, heavy strategic pace, and one extra unit-equivalent of transport cost when outside supply. Walker refits cost 100 materials. Neither adds tactical attack power. Strategic auto-resolution approximates equipment protection with +20% strength for heavy equipment and another +20% for walkers.
- Composite Armor adds 1 absorption only to armored companies. Total absorption from equipment, Sapper armor and Sentinel specialty is capped at 3; damage retains its normal minimum of 1.
- Combined Arms restores up to 1 AP only to non-holding friendly units adjacent to a different friendly role. It works once per battle and cannot exceed normal AP or refresh attacks.
- Siegecraft requires selecting a Sapper or artillery unit with an unspent attack and 2 AP, then selecting a wall within 3 Manhattan tiles. Breaching consumes those AP and the attack. Only that wall is removed, once per battle.
- Recovered AI restores only the selected non-holding friendly unit to full AP, once per battle. It does not refresh attacks or create additional construction actions.
- Sapper Fortification Training builds full cover in one action, still consuming the unit's construction/attack allowance. Weapon and movement improvements apply only to the specified role.
- Field Medicine doubles normal healing of surviving wounded troops at friendly settlements, preserving experience. Trauma Care adds 1 HP of healing per troop. Neither increases replacement slots.
- Modular Fabrication reduces automatic replacement equipment costs by 25%, rounded up. Its immediate refit replaces up to two lost troops for 20 materials plus one civilian and two food each. New replacements have no veteran experience. Refits consume the company's turn and require a friendly settlement.
- Autonomous Machinery adds two training points at military works only when connected and supported by a working materials extractor. It halves transport material costs, rounded up, and food follows the reduced material cost. It does not remove supply drain or grant attack power.
- Industrial Automation adds two construction points per staffed capital Workshop slot. Its provisioning operation and gold income remain.
- Strategic conversions, trade, survey and settlement sponsorship share one operation allowance per turn and pay their listed costs.

## Prerequisites and compatibility

Metallurgy no longer requires Agriculture; an artillery opening does not force farming research. Combined Arms requires Professional Armies and rewards any mixed force rather than requiring cavalry. Modular Fabrication requires Metallurgy rather than medical research. Other cross-discipline requirements retain their capability connections.

Existing version 3 research catalogs migrate to revision 2 without losing discoveries, active progress, saved cards or random state. Newly eligible cards fill empty offer slots; existing cards remain. Version 2 campaigns retain their original compatibility migration. Active battles keep their saved combat snapshot; newly started battles use the revised equipment and doctrine effects.

Walkers remain company equipment using existing unit roles and art. This is not a full unit blueprint editor. New costs, healing, armor and doctrine values are starting playtest values; especially check armored Sappers, mixed formations, and artillery screening.
