# Ashfall — The Iron Frontier

A browser-playable, turn-based city-state strategy prototype set in an industrial post-AI wasteland. Built with TypeScript, React, Phaser, and Vite.

## Repository and public playtest

Canonical source: https://github.com/jontrieu22-lang/sturdy-bassoon

Public playtest: https://ashfall-iron-frontier.mrcatto12.chatgpt.site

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

## Play the first slice

1. Commission a foundry upgrade, extraction research, troops, or a generator from the city panel. Costs are charged immediately; at most four projects run simultaneously.
2. Select map hexes by clicking them or using the accessible sector selector.
3. Construct extractors on controlled deposits for materials, supplies, or data.
4. Establish outposts within three hexes of your capital or a completed outpost. They claim adjacent hexes. Outposts never become cities.
5. End turns to collect production and advance projects. Completed projects begin contributing income on the following turn.
6. Complete the five “First Foothold” objectives, then continue developing the region.

Recruitment reserves 100 civilians at commissioning and adds 100 troops at completion. Every 100 troops consumes 10 supplies per turn; each outpost consumes 5. Power is operating capacity, with pending construction reserving its future requirements. Cancelling a project refunds its full cost and reserved civilians. Local browser storage autosaves every action; the save button explicitly saves, and New Campaign asks before replacing it.

## Current scope

Implemented milestones 1–2: handcrafted hex map, terrain and resource deposits, one capital, outposts and influence, extraction, investments, research levels, recruitment, power capacity, work orders, production forecasts, event log, introductory objectives, and local save/load.

The Redridge empire is a static map landmark in this slice. Army movement and customization, tactical battles, enemy AI, conquest, city integration, and victory/defeat are **not implemented yet**. The code does not allow founding additional cities; future cities will only come from conquest.

No account, backend, analytics, external font service, or server-side save is required. All artwork is procedural Canvas/CSS; typography is bundled locally. The visual implementation is a stylized map rather than the detailed 3D concept art.

## Architecture

- `src/game.ts`: pure simulation rules and versioned save serialization. No rendering dependencies.
- `src/Map.tsx`: Phaser world-map presentation and selection events.
- `src/main.tsx`: React management interface, commands, and local persistence.
- `src/style.css`: responsive industrial visual system.
- `tests/game.test.ts`: economic, territorial, and persistence tests.

UI commands call the simulation's validation rules; the same rules determine whether an action is available. The React state is the source of truth, with Phaser only rendering it and sending selection events.

## Validation

`npm test` verifies resource accounting, construction timing, power reservations, troop upkeep, cancellation refunds, influence/extraction rules, research yields, long-run nonnegative balances, and save round trips. `npm run build` includes strict TypeScript checking.

Browser interaction and visual QA remain unverified in the initial delivery: the managed preview relay timed out before serving a browser URL. The production build succeeds; Phaser emits a bundle-size advisory (~340 KB gzip for the engine).

## Next milestones

1. Persistent formations, equipment and transport options, terrain-aware routes, and army splitting; the slowest formation limits strategic movement.
2. Formation-scale turn-based combat with cover, action points, overwatch, retreats, and persistent casualties.
3. Rival strategic AI, empire conquest, captured-city integration, and a complete short campaign.
