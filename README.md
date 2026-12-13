# Steel and Alloy

A browser-playable, turn-based city-state strategy prototype set in an industrial post-AI wasteland. Built with TypeScript, React, Phaser, and Vite.

## Repository and public playtest

Canonical source: https://github.com/jontrieu22-lang/sturdy-bassoon

Public playtest: https://steel-and-alloy-combat.vercel.app

The public Sites deployment is published separately; pushing to this repository does not automatically deploy it.

## Run

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Vite listens on port 3000. Open the URL printed in your local terminal. In Codex Cloud, use a configured HTTP preview or supported SSH forwarding; Cloud localhost is not your computer's localhost.

```sh
npm test
npm run build
```

Production files are emitted to `dist/` and can be served by any static host.

## Play the frontier update

Play is open-ended. You can continue past turn 50, complete research and conquer rival capitals without ending your world. Losing Ironhaven ends play. Find frontier reports, logistics and repairs under Menu → Realm. Select Knowledge or Research to choose a discovery.

Every new world generates a seeded 50 × 50 hex map (2,500 tiles). The village starts at the center with 180 villagers, 20 militia, a basic workshop and a scouting airship. Nearby resources are guaranteed, while the rest of the world varies with the seed.

1. Open **Manage village** or click the village on the map. The council window has Construction, Troops, and Research & Development tabs.
2. Commission investments using shared reserves and four project crews. Train 25 villagers per recruitment project.
3. Drag the world to pan; scroll or use the buttons to zoom. Use Home, Airship, or the coordinate fields to navigate without dragging.
4. Select a destination within the outlined flight range and choose **Scout selected sector**, or use the six directional controls. The airship flies up to four hexes per turn over any terrain and reveals two hexes around its entire route.
5. Unknown tiles conceal terrain, deposits, and rivals. Previously explored tiles remain charted but dim outside current sight. The village reveals a radius of three; outposts reveal two.
6. Construct extractors on visible, controlled resource deposits. Build outposts within three hexes of a completed settlement to extend influence. Outposts never become cities.
7. End turns to collect income, progress projects and restore airship range. Completed projects start producing on the following turn.

Costs are charged immediately. Troop training reserves villagers and adds supply upkeep on completion. Cancelling a project refunds costs and reserved villagers. Power is capacity; pending projects reserve their operating requirements.

## Council and delegation

Open **Council & delegation** beside Manage village. Every leader starts **Off**. **Advise** proposes a project without spending; **Approve current advice** executes it immediately. **Automate** carries out one eligible order at turn end. You can skip a leader for one turn or switch them off at any time.

- **Mara Voss, Marshal:** explores nearby or toward a chosen direction using the airship's remaining movement. Pathfinder reduces delegated flight cost from 8 to 4 supplies. Known rival territory is avoided; unseen terrain/resources are not used to choose routes. Manual flying remains free.
- **Ivo Calder, Steward:** prioritizes balanced development, materials, supplies, or power. Salvage Engineer saves 10% of materials on delegated construction. Only visible, controlled deposits are eligible. The Steward does not recruit troops or found outposts.
- **Dr. Elara Quill, Scholar:** prioritizes discoveries in one of five disciplines, balances exploration, improves extraction, or conserves knowledge. Priorities bias future discoveries. Archive Specialist advances delegated breakthroughs 25% faster and reduces extraction refinements by one turn.

Set separate material, supply, and data spending caps and reserves for each leader. Orders resolve in **Steward → Scholar → Marshal** order **before production income**, using the same validation and forecast as the displayed plan. Each leader can act once per turn, including approved advice. Cancelling a commissioned project refunds resources but does not restore that council action or allowance during the same turn. Reports retain the most recent eight turns and explain executions, advice, and blocked orders.

Personal command has 5 proficiency in every discipline, represented by a 5% resource discount on manual projects in one chosen focus. Choose Development, Military training, or Research before commissioning a manual project. The focus locks on that first manual project and unlocks next turn. Council perks apply only to delegated orders, not to every project in the village.

Existing world saves automatically gain the council with all positions Off; their maps, resources, exploration, and jobs are preserved. Combat automation and army command remain future work.

## Saves and new worlds

The world seed, explored hexes, airship position and remaining movement, economy, and work orders autosave under `ashfall-save-v2`. Reloading preserves the same world. **New random world** asks before replacing the current campaign. Version 1 prototype saves remain under their original key and are not silently overwritten; they cannot be loaded into the new map rules.

## Current scope

Implemented: seeded world generation, fog of war, airship reconnaissance, pan/zoom, coordinate navigation, village council, investments, research, recruitment, outposts and influence, extraction, power, work orders, event updates and local saves.

Rival enclaves are static and hidden until discovered. Field armies, army customization, tactical battles, rival AI, conquest and victory/defeat are still future milestones. Additional cities will come from conquest, not outpost upgrades.

All artwork is procedural Canvas/CSS. Fonts are bundled locally. There is no backend, account, analytics, or external font service.

## Architecture

- `src/game.ts`: deterministic seeded terrain, visibility, exploration, investment rules, and versioned saves. No rendering dependencies.
- `src/Map.tsx`: camera-culling Phaser map, fog rendering, pan/zoom, and selection.
- `src/main.tsx`: village council, exploration controls, accessible dialogs, and local persistence.
- `src/style.css`: responsive industrial visual system.
- `tests/game.test.ts`: economic, territorial, and persistence tests.
- `src/CouncilPanel.tsx`: council assignments, budgets, order previews, and reports.
- `tests/council.test.ts`: delegation, reserves, perks, overrides, migration, and sustained automation tests.

UI commands call the simulation's validation rules; the same rules determine whether an action is available. The React state is the source of truth, with Phaser only rendering it and sending selection events.

## Validation

`npm test` covers 2,500-tile generation, seeded reproducibility, viable openings across 50 seeds, visibility and remembered terrain, flight limits and reset, hidden construction rejection, outpost sight, investment accounting, recruitment, refunds, power, the opening loop, and exact world/save restoration. `npm run build` performs strict TypeScript checking and a production build. Phaser emits the expected engine bundle-size advisory.

## Next milestones

1. Persistent formations, equipment and transport options, terrain-aware routes, and army splitting; the slowest formation limits strategic movement.
2. Formation-scale turn-based combat with cover, action points, overwatch, retreats, and persistent casualties.
3. Rival strategic AI, empire conquest, captured-city integration, and open-ended play.

## Squad battles

Open [a practice battle](https://steel-and-alloy-combat.vercel.app/?battle=1) to choose six five-person squads without touching your autosave. Reload to restart.

In a campaign, deploy a squad or the entire garrison from Armies. Move next to a neutral village or rival capital, select it and choose **Command battle**. Starting costs one campaign move. Auto-resolution is also available if the company meets the strength requirement.

On the 11×11 board, select a blue squad and click a highlighted square to move. Highlighted tiles show the total action point cost. Gold outlines mark attack range. The red number previews casualties. Shields reduce damage by one, with a minimum of one. End the round to let defenders act. Up to eight squads per side can deploy at once. Reserves enter between rounds as spaces open.

A victory lets you decide a village’s fate or capture a city. Retreat keeps surviving troops but resets the opposition. Campaign losses persist.

| Squad | AP | Reach | Special rule |
| --- | --- | --- | --- |
| Laser musketeers | 2 | 1–5 | A volley ends activation. At maximum range, damage drops by one. Ruins block the beam. |
| Iron Couriers | 3 | 1 | Mounted mechanical cavalry can move after a strike. One strike per round even at zero AP, with +1 base damage against musketeers. |
| Sappers | 2 | 1–6 | Move 2 tiles per AP and absorb 1 damage per hit. A company with a surviving Sapper can build a connected checkpoint on its tile. |
| Arc artillery | 2 | 4–8 | Ignores ruins. Requires both points to fire. |

Damage depends on squad strength, unit matchup, range and terrain. Attacks from every side deal equal damage under the same conditions.


## Research MVP

The Research window now presents three persistent discovery choices across **Industry, Military, Civilization, Engineering, and Lost Technology**. Each discipline has six technologies. The [full catalog](docs/research-mvp.md) lists prerequisites, point costs, and playable unlocks.

New games begin with zero knowledge. Spend 10 gold once to keep one random card in the three available slots across redraws. The Scholar skips it until you release it without a refund or research it yourself.

Spend knowledge alone to start one multi-turn project. Knowledge production determines progress; the cost is paid once, upfront. Completion redraws discoveries. The Scholar's priority, prior specialties, and reclaimed labs/foundries influence the next draw. Cancelling or reloading does not reroll. Agriculture remains available; Ironsides appears as an extra guaranteed choice on turn 10.

New campaigns research cavalry/artillery recruitment, townships, roads, company armor/walker refits, and tactical abilities. Computing enables paid drone surveys; Autonomous Machinery adds 50% company strength; Recovered AI enables a once-per-battle command override. Strategic research operations appear below the discovery cards. Refits are in Armies and require a friendly settlement.

Version 2 campaigns migrate automatically and retain their previously available actions. Extraction improvements remain separate refinements and share the research team. The version-3 campaign still uses the existing browser storage key. Walker technology is a formation-wide chassis upgrade using existing squad roles/art, not a new fourth squad type or full unit-design editor.
