# Research MVP: discoveries that change how you play

30 technologies, six per discipline. The catalog is implemented in src/research.ts. This replaces the 15 instant-purchase technologies; extraction refinements remain a separate three-level track.

## Research cycle

- Choose from three eligible discoveries, drawn without replacement. Every prerequisite must be complete. Skipped technologies stay in the pool.
- New games begin with zero knowledge. Spend 10 gold once to keep one random card in the three available slots across redraws. The Scholar skips it until you release it without a refund or research it yourself.
- Start one offered discovery for free. Each turn adds current knowledge production to progress. Stored knowledge remains available for operations and extraction refinements.
- Completion activates the unlock and draws new choices. New income bonuses begin contributing on the following turn.
- Cancellation loses progress and keeps the same choices and random seed. Reloading cannot reroll discoveries.
- Discovery work and extraction refinements share the research team. Construction crews can continue working independently.
- Agriculture remains offered until researched. Ironsides becomes a fourth, protected choice on turn 10 and remains until completed. It neither replaces a random card nor interrupts active research.

## Discovery weights and Scholar priorities

Every eligible discovery has positive base weight. Add +2 per prior breakthrough sharing a specialty (capped at +12), +6 for a specialty shared with the latest breakthrough, and +8 for a direct follow-up. The Scholar's selected discipline adds +12. Reclaimed labs add +3 each to Lost Technology; foundries add +3 each to Industry and Engineering (facility bonus capped at +12). These are relative weights, not probabilities.

Priorities shape the next draw even with the Scholar Off. Advise proposes an available discovery; Automate commissions one before income, with knowledge caps and reserves applying only to extraction. Delegated research advances 25% faster. Extraction priority explicitly uses the older refinement track; Conserve spends nothing. Changing priorities or restarting facilities does not reroll the current choices.

## Technology catalog

### Industry

| Technology | Prerequisites | Knowledge | Gameplay unlock |
| --- | --- | ---: | --- |
| Agriculture | None | 40 | Build farmland at Ironhaven; +15 food/turn. |
| Metallurgy | Agriculture | 80 | Salvage materials from knowledge; +12 materials/turn. |
| Steam Power | Metallurgy | 140 | Build the Market; increase strategic march speed. |
| Mass Production | Steam Power | 240 | Assign a fifth project crew; +25 materials/turn. |
| Modular Fabrication | Metallurgy + Field Medicine | 180 | Repair two company casualties at a friendly settlement for 30 materials. |
| Industrial Automation | Mass Production + Computing | 480 | Convert surplus materials into food; +30 gold/turn. |

### Military

| Technology | Prerequisites | Knowledge | Gameplay unlock |
| --- | --- | ---: | --- |
| Organized Militia | None | 40 | Split existing companies into independent formations. |
| Professional Armies | Organized Militia | 80 | Assign a veteran Marshal to a company (+20% strength). |
| Field Artillery | Organized Militia + Metallurgy | 140 | Recruit Arc artillery squads with indirect fire. |
| Combined Arms | Professional Armies + Mechanical Cavalry | 200 | Rally: restore 1 AP to friendly squads, once per battle. |
| Siegecraft | Field Artillery | 260 | Breach: remove one battlefield wall, once per battle. |
| Field Medicine | Organized Militia | 100 | Recover two casualties per company per turn in friendly settlements, paying the normal material repair cost for each. |

### Civilization

| Technology | Prerequisites | Knowledge | Gameplay unlock |
| --- | --- | ---: | --- |
| Township Charters | None | 40 | Develop claimed villages into townships. |
| Road Networks | Township Charters | 90 | Connect towns by road for +25% local output. |
| Commerce | Road Networks + Steam Power | 180 | Develop industrial towns and sell 40 materials for 25 gold. |
| Civil Service | Township Charters + Mathematics | 120 | Assign specialized Growth, Construction or Discovery focuses to towns. |
| Frontier Charters | Road Networks | 180 | Build checkpoints within five hexes of an established settlement. |
| Relief Logistics | Civil Service + Agriculture | 240 | Sponsor 20 new residents for 80 food, once per turn. |

### Engineering

| Technology | Prerequisites | Knowledge | Gameplay unlock |
| --- | --- | ---: | --- |
| Mechanical Cavalry | None | 60 | Recruit Iron Couriers: mobile mechanical cavalry. |
| Ironsides | Guaranteed from turn 10 | 120 | Fit companies with heavy armor (+35% strength, slower movement). |
| All-terrain Drives | Mechanical Cavalry | 120 | Companies cross ridges for 1 movement instead of 2. |
| Logistics Engines | Mechanical Cavalry + Road Networks | 160 | Increase strategic march speed across all companies. |
| Mobile Bridges | All-terrain Drives + Metallurgy | 240 | Pioneers and companies can cross water. |
| Armored Walkers | Ironsides + Electricity | 480 | Refit a company with a walker chassis: +60% strength, heavy strategic pace, normal tactical stride. Costs 100 materials. |

### Lost Technology

| Technology | Prerequisites | Knowledge | Gameplay unlock |
| --- | --- | ---: | --- |
| Mathematics | None | 40 | Restart reclaimed laboratories; +8 knowledge/turn. |
| Chemistry | Mathematics + Agriculture | 100 | Synthesize 50 food from 30 knowledge; +15 food/turn. |
| Electricity | Mathematics + Steam Power | 180 | +40 power capacity; opens powered walker development. |
| Computing | Mathematics | 240 | Survey a radius of five around the Pioneer for 30 knowledge; +20 knowledge/turn. |
| Autonomous Machinery | Computing + Mass Production | 400 | +50% company strength. |
| Recovered AI | Autonomous Machinery + Electricity | 800 | Overclock: restore all friendly squad AP once per battle; +40 gold/turn. |

## Combining units and technologies

Mechanical Cavalry unlocks recruitable Iron Couriers; Field Artillery unlocks Arc artillery. Laser musketeers remain the baseline. Claimed villages heal visiting companies. Upgrading to a township opens the standard training queue with the same research requirements as Ironhaven.

Ironsides adds a company-wide heavy equipment option, which can be combined with cavalry or infantry. Armored Walkers is a company chassis refit, not a fourth squad role: existing units gain the walker movement/strength profile and use existing unit art. The MVP does not yet implement individual weapon slots or a full unit blueprint editor.

Refits require an idle company at Ironhaven, a captured city, or a claimed village. They consume its turn. Walker refits cost 100 materials, cannot stack with Ironside armor, use heavy strategic march rates, and retain normal tactical stride. Splitting formations and assigning a commander are also guarded in simulation rules, not only the UI.

## Lost technology and operations

Computing enables a paid drone survey: reveal radius five around the Pioneer. Known facilities inside your borders can restart without a Pioneer. Normal gold costs apply and laboratories require Mathematics. Recovered AI enables one full friendly AP restoration per battle, without resetting the one-attack-per-round limit.

Rally, Breach, and AI Override each work once per battle and persist through reload. Breach removes the first remaining wall. Strategic conversion, trade, survey, and settlement sponsorship operations share one operation allowance per turn and always pay their listed resource costs.

## Compatibility and balance

Version 2 saves migrate to version 3 while keeping their map, treasury, units, active extraction jobs, and previous unlocks. Formerly available recruitment, town, facility, and armor actions are grandfathered through their corresponding technologies. Original purchased branch levels retain their economic bonuses, including the old Armored Divisions strength bonus. The browser storage key remains ashfall-save-v2 so existing campaigns are found.

New campaigns begin without those grandfathered unlocks. Save validation checks prerequisites, offers, RNG state, active progress, and refund amounts. Costs and weighting caps are initial playtest values; there are no mutually exclusive disciplines.
