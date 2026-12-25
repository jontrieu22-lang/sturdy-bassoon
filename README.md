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

## Opening guide

[Practice the opening](https://steel-and-alloy-combat.vercel.app/?fresh=1) in a temporary world. Reload to restart without affecting your saved world.

**Welcome to Ironhaven** explains the goal for your map. Choose **Begin your reign** to follow the guide or **Play without the guide** to start independently. Existing saves resume without the welcome screen.

1. Move the Pioneer to the marked alloy mine and claim it.
2. Train a Laser musketeer or keep your resources. Training uses Ironhaven’s normal queue. The recruit joins your company next turn if it stays in Ironhaven. If you march early, the recruit forms a new company at home.
3. Choose a building, start research and end the turn. Other choices through the full menus count too.
4. Move beside a neutral village and select the crossed swords. Through turn ten, compare the current formation, Line, Wedge and Spread. The suggestion favors a win, then fewer units lost and less damage. Both manual and automatic battles use your selection. In an offensive battle report you can save all promotions for the survivors’ next battle before making any picks.
5. Victory claims the village. Rest there to heal. The guide offers one optional next move through turn ten. Select **Menu** to leave the guide at any time.

Open **Economy** or **Research** directly from the first guide card, or use **Menu** in any saved world to replay either lesson. If you end the first turn early, the guide still offers unfinished lessons on turn two. You can also find them in Treasury, City → Economy, and Research. The two links below use temporary worlds.

- [Economy tutorial](https://steel-and-alloy-combat.vercel.app/?fresh=1&tutorial=economy) explains the resource bar and army wages. Preview how taxes affect growth, production and net income. Only applying a new policy starts the five-turn lock.
- [Research tutorial](https://steel-and-alloy-combat.vercel.app/?fresh=1&tutorial=research) previews banked points and the next turn’s progress. It also explains stored knowledge, saving cards and new draws. With an active project, the lesson uses your current progress.

## First 30 turns

The sandbox has no deadline. Try [a fresh world](https://sturdy-bassoon-git-dev-digital-carnival.vercel.app/?fresh=1) without changing your save.

- Open **Frontier** to locate the Automata patrol guarding a materials deposit. Defeat it for 90 materials and 25 gold. The nearby village has its own defenders.
- Check **Treasury** for the next collection after council orders. The first three capital buildings cost production alone. Later projects require materials upfront. Switching back to a funded project is free. The first three field units consume one food each, additional units consume three each.
- Inspect a village to see its potential specialties before attacking. Breadbasket, Manufacturing and Research boost local yields. A Trading depot costs 120 materials and adds 12 gold per turn while its town has a working road to the network. Garrison restores 1 extra HP per wounded unit each turn. Working roads extend friendly support and boost output.
- Open **Frontier** for rival targets. Redridge favors checkpoints, Brasswatch trade routes, and Cinderhold industry. A legion occupying a site can disrupt it for three turns. Intercept it or negotiate a truce to restore access earlier.

## Landmarks and the Chronicle

Open **Realm → Frontier** for a bearing and distance from Ironhaven. Take the Pioneer to the signal and keep one move to investigate. Each landmark offers one permanent choice. Salvage it for supplies now or invest materials to restore it.

| Landmark | Restore | Salvage |
| --- | --- | --- |
| Glass Meridian | 180 materials for 10 knowledge per turn | 100 gold |
| Titan Works | 220 materials for 5 production per turn in Ironhaven | 240 materials |
| Last Relay | 150 materials to recruit the Ninth Lancers, veteran Iron Couriers with 50 XP | 180 food and 45 gold |

**Realm → Chronicle** records major battles, veteran names and losses, settlement changes, treaties and discoveries. Use a record to revisit the location or find a surviving company. Ironhaven’s skyline grows with civic projects, industry and the Market.

A legion that takes a claimed settlement can hold it indefinitely. Its buildings, population and specialty remain intact. To restore its income, roads and recruitment, win a battle there, negotiate a withdrawal for 160 gold plus 60 per settlement level, or capture the rival capital. An eight-turn truce starts at 80 gold and costs 40 more each time with the same rival. It leaves occupied towns in rival hands.

## Planning purchases

Select **Gold → Save for** to earmark funds for one project. Your council can spend the surplus. Direct orders can still use the reserve. Wages, repairs and upkeep continue. Estimates use current net income and base costs, before personal discounts, future production, tax rounding and world events.

A new game starts with 100 gold, 240 materials, 240 food and zero knowledge. Before taxes and expenses Ironhaven generates 12 gold, 30 materials and 30 food per turn. The first Granary, Workshop and Trading Post use production alone. About two thirds of the capital's food surplus grows its population. The rest enters stores. In a developed town, residents eat first, then half of the surplus supports local growth and the remainder feeds Ironhaven.

| Unit | Gold | Materials | Food | Gold per turn |
| --- | ---: | ---: | ---: | ---: |
| Musketeers | 25 | 60 | 10 | 2 |
| Iron Couriers | 40 | 100 | 10 | 4 |
| Arc Artillery | 50 | 140 | 10 | 5 |
| Sappers | 35 | 80 | 10 | 3 |

The initial 180 civilians contribute 3 gold in standard taxes on turn one. After 7 gold for the starting army, the first collection nets 8 gold. Check **Gold** for the breakdown and a bearing to a nearby Gold mine. A Trading Post adds 5 gold per turn. Administration costs 2 gold for a claimed village, 4 for a township or 6 for an industrial town. Each holding after the first adds 1 more gold in overhead, counting captured capitals. Civil Service halves that overhead, rounded up. AI Administration removes both charges.

Heavy companies pay double wages. Each field unit beyond five across all companies consumes 5 extra materials per turn. Destroyed units are permanently lost. Training new units requires a new order. In older saves, check the Marshal's caps before delegating recruitment.

Defeating a neutral village automatically claims it. Claimed villages produce food and heal visiting companies at turn end. Pay 90 gold, 600 materials and 180 food to unlock building plots, road construction and unit training. The time-to-afford preview estimates how long saving will take before and after a purchase at current income. Industrial towns require Commerce and another 180 gold, 1,000 materials and 300 food. A working road raises food and materials by 10% and gives research towns 1 extra knowledge. Road Networks raises these bonuses to 25% and 3 knowledge.

Open a developed town's **City** tab to choose Growth (+4 food), Construction (+2 production) or Discovery (+2 knowledge). Civil Service raises those bonuses to +8, +3 and +4. The **Economy** tab lets you move 30 residents between developed settlements for 60 food. Leave at least 30 behind. Resettlement lets you move 30 or 60 residents for 1 food each.

Read the [100-world economy results](docs/economy-playtest.md) for strategy comparisons.

## Building a town

Open **City** in Ironhaven or **Manage** in a claimed township. Choose a plot and pick a building. Choose another plot or an upgrade to add it to the construction queue. Each settlement spends its production in order, carrying unfinished work between turns and applying spare production immediately to the next project. Training runs independently.

- Each settlement produces one base point plus one point per 60 local civilians. Worked land, unassigned town crews, buildings, focus and tax policy also affect the total. Recruiting civilians can slow construction.
- Click a queued project to find its plot. Use the arrow to build it first without losing progress. **×** refunds the investment and discards work on that project. Canceling an upgrade preserves the existing building. Estimates use current output.
- Ironhaven starts with seven street plots. Start with a Granary, Workshop or Trading Post. Townships have four plots and their own building choices. Select any open plot to queue another copy of an unlocked building, even while the first is under construction. Each copy costs the same, adds its own output and has separate crews and upgrades. The construction queue shows the district for each order.
- **Watchtowers** cost 100 materials and 40 production on any regular plot in Ironhaven or a developed town. Each completed plot costs 2 gold per turn and puts two fixed watchtowers on hills when the settlement is attacked. They use Musketeer attacks with a five-tile reach and occupy separate positions from your eight mobile units. A battlefield has eight tower positions. Extra plots cover vacant positions in future battles. Each tower has 10, 12 or 14 maximum HP by building level. Damage carries between battles, including auto-resolved victories. Open the plot to repair or rebuild either tower independently for 5 materials per missing HP. Occupation suspends defense, repairs and upkeep.
- **Build city level** appears with one unfinished plot left on the highest floor. Finish every plot, including any center, and reach 270 residents in Ironhaven or 120 elsewhere. Level 2 costs 180 gold, 600 materials and 120 local production. At 12 production per turn it takes 10 turns. Each further level costs another 90 gold, 300 materials and 60 production on top of the last price. All levels share crews and a construction queue. Buildings keep producing when you switch levels.
- Captured capitals keep their conquest rewards and start with 120 residents, four empty plots and their own construction queue. Open a city from its map label or Ironhaven’s list of captured capitals. Towns and captured capitals get four regular plots on every new floor. Ironhaven gets seven.
- Choose **one** permanent centerpiece per upper deck. Glasshouse adds 16 food, Steelworks adds 12 materials and 2 production, Observatory adds 10 knowledge and Sky market adds 6 gold. Each crew or building upgrade repeats its base output. The first crew also activates the plot bonus.
- The surrounding plots allow the same building choices and repeats as the street. Across all levels, only the first two Survey offices increase territory and Pioneer movement. Each Barracks adds training capacity. The 20% recruitment discount applies once. When loading a three-platform save, the middle industry (or first occupied platform) becomes the center. Other platforms convert to the corresponding regular buildings with levels, crews and proportional construction progress preserved.
- Use **View town** to hide the markers. Homes, roads and the central hall change as the settlement develops. A Granary adds fields, a Workshop brings a railway, and a Trading Post or Exchange opens market stalls. The local railway is decorative. Build roads between settlements separately.
- Select a completed building to raise it to level II for 35 gold, 100 materials and 36 production. Level III costs 75 gold, 240 materials and 64 production. Each level adds output and opens another optional crew slot for buildings that use crews.
- One crew per 90 capital residents or 60 town residents is available. Assigning a crew moves it from working the land in Ironhaven or from local construction in a township. The first crew activates the location bonus. Release workers to return them to their previous jobs. Assignments beyond available population pause until residents return.

## From industry to expansion

Open **Armies** or click a settlement’s castle and open **Army Assembler**. Click a unit portrait to pay for it and add it to that city’s queue. Ironhaven draws from reserves first. Townships, industrial towns and captured capitals draw recruits from their own populations. The blue bars show training progress. Click **×** to refund that order and return its recruits. Only the cancelled unit loses progress.

- **Training** starts at two points per turn in Ironhaven. Musketeers and Sappers cost one point each, Iron Couriers cost two and Arc artillery costs four. A linked foundry halves the cost of Couriers and artillery. Barracks, a level 3 workshop and 360 residents each add a point.
- **Deployment** happens as each unit finishes. Spare points go to the next order immediately. Try ordering two Musketeers followed by artillery. At two points per turn, both Musketeers deploy next turn and the artillery joins them two turns later. A new company forms if the previous one leaves town, reaches 40 troops or the queue empties before you place the next order. Previously saved bulk orders still deploy together.
- **Townships** train independently at one point per turn, plus one with Township Charters. Upgrading to an **industrial town** keeps the queue and unlocks one extra point each for a local Workshop, 180 residents and a working road, plus access to linked foundries. Occupation pauses orders until liberation. After Mass Production, open the training details in Armies to build military works for 140 gold and 420 materials. They add two points while connected to a working materials extractor.
- **Captured capitals** start with three training points per turn. Open **Armies** at the city to recruit and deploy reinforcements there. Each city has its own queue. Your first capture in Quick conquest also reveals the other capital tiles.
- **Territory** affects army wages and strength. Friendly settlements, connected checkpoints and working road corridors grant +10% strength at base wages. Neutral ground adds 25% to wages and hostile land adds 50%. Round each company's surcharge to the nearest gold. All companies still pay ordinary food and equipment upkeep. Distance alone never causes damage, though unpaid wages still do. After Road Networks, starting on a working road adds 1 AP, or 2 AP under Quartermaster Vale.
- **Realm → Rivals** shows each rival's war economy. They pay to raise and maintain legions. Holding an enemy frontier deposit cuts its output until you leave or agree to a truce. You can pay a single threatening legion to withdraw. The payment goes to the rival, who can spend it on another army.

## World size and rival empires

**Quick conquest** is the default for new games. On a 21 × 21 map, Redridge, Brasswatch and Cinderhold start 7–8 hexes from Ironhaven. Check **Menu → Realm → Rivals** for scouting directions and progress. Capture all three capitals to win. You can keep playing after victory.

**Grand world** keeps the open-ended 50 × 50 map with five rivals 11–12 hexes away. Glassport and Westforge join the other three empires. Each empire has its own border color.

Existing saves keep their original map and rules. Try Quick conquest at `/?fresh=1` without saving, or choose a size under **Menu → New world** to replace the current world.

Rivals begin paying for small expeditionary armies on turns 4–6. Their targets depend on distance, preferred resources, rival holdings and your expansion. Expect competition over villages on the way to other capitals. A larger empire attracts more attention. Starting on turn 14, rivals that have located Ironhaven can prioritize it directly. Only one legion at a time can choose it as a new objective until turn 32, when two can. Nearby armies can still clash.

Redridge favors independent villages. Brasswatch stays within a six-hex region to defend its interests unless called into a coalition. Cinderhold produces 12 extra materials per turn and targets industrial sites. Glassport races for relays and adds a training point from turn 12. Westforge looks for weakened rivals and capitals without a field army.

Destroying a legion reveals its capital and pauses that empire’s recruitment and existing training for the next four turns. The capital has two fewer defenders until training resumes. Select **Counterattack** on the map or in **Realm** to locate the opening. A victory on turn 10 gives you through turn 14 to attack. Already deployed legions keep moving. A legion that breaches Ironhaven must wait two turns before it can attack again. Check **Realm → Rivals** for recovery dates.

A village claimed in combat yields 25 gold, 60 materials and local maps of the terrain within three hexes. Every tile revealed by scouting, recovered maps or surveys stays visible, including changes to ownership and enemy movements. Fog covers only unexplored land. A captured capital yields 50 gold and 120 materials immediately alongside its permanent bonuses. Liberating an occupied town restores its output without awarding more stores.

Rival legions resolve their own clashes on the strategic map, carrying roster losses and wounds into subsequent battles. They can take a village from another empire or lay siege to its capital. Every six points of siege damage remove one defending unit from a player assault. Defenses recover two points per turn after the siege lifts. At 36 damage, a surviving besieger annexes the rival and inherits its villages and frontier. If you conquer the victor’s home capital, its annexed capitals become independent again.

Open **Menu → Realm → Rivals** to follow sieges, find scouted capitals and negotiate. When one empire leads outright with at least two points (one per village, two per captured capital), you can pay a smaller empire the truce price for an eight-turn alliance against that leader. Its legions march on the leader and continue training. A regular truce pauses its training. Attacking your partner breaks either agreement.

## Choosing where to expand

Open **Menu → Realm → Frontier** for scouting directions from Ironhaven. Each new map rotates three regions around the capital. Each region has two villages with installations in Quick conquest and three in Grand world. Chart one to reveal its name and location. Defeat the village defenders to gain the installation’s bonus. Occupation suspends its output.

| Region | Installation | Extra income per turn | Staffed building when upgraded to a township |
| --- | --- | --- | --- |
| Iron March | Old arsenal | 12 materials | Workshop and 1 extra training point per turn |
| Gilt Vale | Imperial mint | 5 gold | Exchange |
| Signal Reach | Relay tower | 6 knowledge | Archive |

The inherited building occupies one regular plot. Reassign its crew as needed. Arsenals qualify for Manufacturing and relays for Research even without an adjacent deposit. Older saves retain existing holdings and buildings. Available neutral villages receive installations on first load, so an established empire may have fewer sites left to discover.

Frontier marks threatened sites with red rings on the minimap. Select a field report to view its destination or locate a visible force. A legion in fog can threaten a known location without revealing its position. Rival border changes on charted tiles appear in Frontier for four turns and remain in the Chronicle.

Each captured capital earns 20 gold per turn. Redridge also adds one training point in Ironhaven, Brasswatch adds 8 gold, Cinderhold adds 24 materials, Glassport adds 12 knowledge and Westforge adds 20 food per turn. Check **Realm → Rivals** for each empire’s targets, industry and truce offers.

**Realm → Milestones** records the turn you earn each of six achievements, plus the victory turn in Quick conquest. These are optional and never end play.

## Play the frontier update

Play is open-ended. You can continue past turn 50, complete research and conquer rival capitals without ending your world. Losing Ironhaven ends play. Find frontier reports, logistics and repairs under Menu → Realm. Select Knowledge or Research to choose a discovery.

Each new world starts with 180 civilians and 20 troops at Ironhaven. Company 1 starts with two Musketeer units and one Sapper unit. Each draws five people from the strategic reserve, leaving five available. The company costs seven gold and three food per turn in field upkeep. Choose any combination of these opening moves.

- **Explore.** Select a beacon or open Frontier. Any company or the Pioneer can claim a gold cache or visit a contact. Only the Pioneer can investigate a blue anomaly. The chosen unit spends one move on the site. The Pioneer starts with two moves per turn. Reach a nearby anomaly on turn one and search it on turn two. Your company can claim the other site on turn one. The Survey office increases Pioneer movement to three.
- **Claim a site.** Click **Materials** or open **Ironhaven → Economy**. Select the nearby alloy mine and send your Pioneer or a company with Sappers. Even after the last step you can pay **15 gold** to activate it. The mine produces **12 materials per turn** while you explore elsewhere. Sites require no power, checkpoint or road. Neutral Gold mines cost 15 gold to claim and earn 4 gold per turn, or 5 with a working road. Farmsteads supply 16 food and Research stations supply 8 knowledge per turn. Food goes through the usual growth and storage split.
- **Develop infrastructure.** From turn one, build a road to a connected settlement for 20 materials per hex before discounts. It raises site output by 10%, rounded to whole units with a minimum gain of 1. **Road Networks** raises this to 25% and lets you spend 120 materials to build one permanent resource site on an empty tile beside a city or township. Choose its output in Economy. If the route is cut, the site keeps its base income. Occupation of the site itself suspends production.
- **Take rival sites.** Clear defenders and move a company onto a rival resource site. With movement left and no truce, spend 15 gold and the rest of its march to seize it. Taking a capital transfers its remaining frontier sites.
- **Reclaim ruins.** A Pioneer or a company with Sappers can pay to restart a dormant foundry or laboratory outside your borders. Inside your territory, restart remotely. Foundries cost 80 gold and 150 materials. Labs cost 60 gold and 120 materials and produce 8 knowledge per turn. Ancient Data Recovery increases that to 15 and decodes a blueprint for each lab, including existing labs, while designs remain. Checkpoints still extend military support to neighboring tiles for 4 gold per turn.
- **Find your next settlement.** Quick conquest has 12 neutral villages and Grand world has 28. Open **Menu → Realm → Frontier** for directions to the nearest unexplored village or click a charted one to center the map. Older saves add villages and camps only on suitable unexplored land.
- **Clear a camp.** Rogue and Automaton camps (two of each in Quick conquest and four of each in Grand world) take turns launching raids, with the first warning on turn 3. One unit leaves on turn 6, two on turn 18, three on turn 30 and four every 12 turns from turn 42 onward. Intercept a party with a company to earn combat XP. The camp has its own guards. Only one party can be active. Frontier gives three turns of warning. Camps target the nearest settlement held by you or a rival. A successful party takes up to 35 gold and 70 materials and returns to camp. Raiders cannot damage capital integrity. Move a company adjacent, select the camp and choose manual combat or auto-resolve. Victory pays 75 gold for a Rogue camp or 100 for an Automaton camp, once. Clearing a camp permanently cancels its future raids. Existing parties keep marching. Ruins remain passable and cannot be settled or used for checkpoints.
- **Capture a village.** March a company next to it and attack. Command the battle or auto-resolve it. Victory claims the village, moves your survivors inside and reveals nearby terrain. If a field army is on the same tile, defeat it first and then attack the garrison.
- **Develop.** Select a plot in Ironhaven and choose a building. A Granary grows the population and unlocks Barracks. A Workshop boosts materials and production, unlocking the Archive and then the Survey office. Commerce converts every Trading Post to an Exchange, raising base income from 5 to 10 gold. Existing plots, crews, levels and queued work stay in place. Future builds use the upgraded plan. The first building usually takes three or four turns at the default citizen priority. Switching projects preserves progress. Research runs independently of construction.

City upgrades appear under **Economy** when relevant. Finish a Workshop to upgrade industry, discover Agriculture to improve farmland, or research Steam Power to build a Market. Find extraction refinements under **Research** after building an extractor.

Expeditions can rescue 45 civilians, recover 70 materials and 20 gold, deploy one Musketeer unit, or bank 18 research points. Recovered machinery adds five base production for three turns. A merchant caravan buys 40 food for 20 gold once per turn in the Treasury for three turns, including the turn it arrives.

Older saves retain their terrain and existing armies. Construction progress scales to the revised costs. Open `/?fresh=1` to try the new opening without replacing a save.

## Council and delegation

Open **Council & delegation** beside Manage village. Every leader starts **Off**. **Advise** proposes a project without spending; **Approve current advice** executes it immediately. **Automate** carries out one eligible order at turn end. You can skip a leader for one turn or switch them off at any time.

- **Mara Voss, Marshal** can direct Pioneers and multiple selected companies on the same turn. Enable the Marshal in **Council**, then assign orders there, under **Armies** or on a selected company. New armies start on **Manual**. A successful manual march or attack takes back that company. Splitting or reorganizing companies returns the affected formations to manual control.
  - **Explore** charts the frontier, avoiding known rivals and visible enemies. Exploring companies still pay field wages and can be attacked.
  - **Auto-attack** holds position until it can intercept a visible field force. The Marshal requires a 40% strength advantage at the attack position and a simulated win with no unit losses. Damage persists. The Marshal respects truces and leaves attacks on settlements and camps to you.
  - **Return & reinforce** regroups at Ironhaven and queues one Musketeer per turn up to 40 troops, subject to reserves, spending caps and positive projected income. Existing saves keep previous defense and recruitment permissions.
  - Choose a direction or **Pioneers stay put** separately. Automatic Pioneer trips cost 4 food each and rotate priority when the cap is tight. Moving a Pioneer yourself switches it to Manual. New games allow 14 food per turn for one Pioneer and one reinforcement. Existing saves keep their caps.
- **Additional Pioneers** cost 25 gold, 60 materials, 10 food, one local civilian and two training points in the Army Assembler. Each starts on Manual. The Pioneers button opens the roster once you have more than one. Select **Find** to center the map and see movement options.
- **Ivo Calder, Steward:** prioritizes balanced development, towns, materials, food or gold. Salvage Engineer saves 10% of materials on roads, town growth and industrial projects. Extractors require controlled deposits. The Steward leaves recruitment and checkpoint construction to you.
  - In **Council → Steward → Town focus**, choose **Any town** to rotate one economic project per turn across eligible settlements, or select Ironhaven, a claimed village, a township or a captured city. A specific focus waits if you lose control. A village must grow into a township before local construction can start.
  - **Balanced development** looks for village growth, roads and missing buildings. **Gold**, **Food** and **Materials** target local Exchanges, Granaries and Workshops respectively. The Steward can upgrade them when idle and within budget. Active queues, paused upgrades, extra floors, duplicate plots, defenses and their repairs remain under your control.
  - In **Council → Pioneer orders**, choose **Steward · Explore** or **Steward · Claim** for each Pioneer. Enable **Pioneers only** to keep construction manual. Other Steward priorities fund development first. Moving a Pioneer manually pauses its orders and keeps its filters.
  - Choose a fixed search center and radius. Claim can target sites inside or outside your borders and limit purchases to gold mines, alloy mines, farmsteads or research stations. Each Pioneer heads for the nearest matching neutral site via charted terrain and buys at most one per turn for 15 gold. If there is no match, they explore for more within the radius. Explore never buys. The Steward checks spending caps, reserves and Treasury goals before paying 4 food per trip and any claim fee.
- **Dr. Elara Quill, Scholar:** prioritizes discoveries in one of five disciplines, balances exploration, improves extraction, or conserves knowledge. Priorities bias future discoveries. Archive Specialist advances delegated breakthroughs 25% faster and reduces extraction refinements by one turn.

Set spending caps and reserves for each leader. The Steward can expand township budgets on request. Orders resolve in **Steward → Scholar → Marshal** order **before production income**, using the same validation and forecast as the displayed plan. Each leader acts once per turn, including approved advice. The Marshal resolves assigned units in sequence within one shared budget. Cancelling a commissioned project refunds resources but does not restore that council action or allowance during the same turn. Reports retain the most recent eight turns and explain executions, advice, and blocked orders.

Personal command has 5 proficiency in every discipline, represented by a 5% resource discount on manual projects in one chosen focus. Choose Development, Military training, or Research before commissioning a manual project. The focus locks on that first manual project and unlocks next turn. Council perks apply only to delegated orders, not to every project in the village.

Existing world saves automatically gain the council with all positions Off; their maps, resources, exploration, and jobs are preserved.

## Saves and new worlds

The world seed, explored hexes, Pioneer position and remaining movement, economy, and work orders autosave under `ashfall-save-v2`. Reloading preserves the same world. **New random world** asks before replacing the current campaign. Version 1 prototype saves remain under their original key and are not silently overwritten; they cannot be loaded into the new map rules.

Fonts are bundled locally. There is no backend, account, analytics, or external font service.

## Architecture

- `src/game.ts`: deterministic seeded terrain, visibility, exploration, investment rules, and versioned saves. No rendering dependencies.
- `src/Map.tsx`: camera-culling Phaser map, fog rendering, pan/zoom, and selection.
- `src/main.tsx`: village council, exploration controls, accessible dialogs, and local persistence.
- `src/style.css`: responsive industrial visual system.
- `tests/game.test.ts`: economic, territorial, and persistence tests.
- `src/CouncilPanel.tsx`: council assignments, budgets, order previews, and reports.
- `tests/council.test.ts`: delegation, reserves, perks, overrides, migration, and sustained automation tests.

UI commands call the simulation's validation rules; the same rules determine whether an action is available. The React state is the source of truth, with Phaser only rendering it and sending selection events.

## Reproduce the balance review

Run `npm run --silent benchmark > /tmp/steel-results.json` followed by `python3 scripts/summary.py /tmp/steel-results.json`. The default compares eight policies on 30 identical seeds through turn 50 and five rosters on 24 battle maps. Set `WORLDS=2` for a smoke test, or `ONLY=world` or `ONLY=combat` to isolate a suite. The tactics script favors immediate eliminations, damage and cover. It does not use construction, withdrawal or special abilities. Human playtesting is still needed.

## Validation

`npm test` covers 2,500-tile generation, seeded reproducibility, viable openings across 50 seeds, permanent visibility and unexplored terrain, movement limits and reset, hidden construction rejection, outpost sight, investment accounting, recruitment, refunds, power, the opening loop, and exact world/save restoration. `npm run build` performs strict TypeScript checking and a production build. Phaser emits the expected engine bundle-size advisory.

## Next milestones

1. Persistent formations, equipment and transport options, terrain-aware routes, and army splitting; the slowest formation limits strategic movement.
2. Formation-scale turn-based combat with cover, action points, overwatch, retreats, and persistent casualties.
3. Rival strategic AI, empire conquest, captured-city integration, and open-ended play.

## Unit battles

The existing **Automata** faction fields six cyborg chassis with roughly 30% less HP than their human counterparts. [See the roster and balance notes](docs/automata.md), or [practice against all six](https://sturdy-bassoon-git-dev-digital-carnival.vercel.app/?battle=automata) without changing your campaign save.

[Practice combat](https://sturdy-bassoon-git-dev-digital-carnival.vercel.app/?battle=1) uses a 200-point budget and leaves the world save alone. In the world, Army Assembler lists unlocked units. Each has its own HP, nickname and experience. A unit at half health deals 60% of base damage before rounding and defenses. Auto-resolve applies damage to unit HP. Only survivors carry their XP and injuries into the next fight. Friendly cities and claimed villages heal each wounded unit by 20% of maximum HP per turn, rounded to the nearest point, for free. Field Medicine doubles that base rate. Trauma Care and Garrison each add 1 HP. Modular Fabrication lets you spend 20 materials and the company’s turn to fully heal up to two survivors.

In **Armies**, a wounded company that has yet to move can spend its full turn and 20 materials on a field repair. It fully heals the survivor missing the most HP. Modular Fabrication heals up to two for the same cost.

On a shared tile, click the castle or settlement name for town management. The Pioneer and company buttons above it select units for movement.

**Defending an attack** pauses play after turn production by default. Enable **Auto-resolve safe garrison defenses** under **Menu → Realm → Frontier** to delegate future settlement defenses with no field company present. Only a predicted victory with zero unit losses is delegated. The full simulation runs and the result appears in Reports. Choose **Command defense** to place all companies at the target and any local garrison, or **Auto-resolve** to see the outcome immediately. Each remaining attack gets its own decision. You cannot retreat after taking command of a defense. Campaign attackers get one extra AP in round one. Fortified defenders take one less damage in their four home columns. These same battlefield bonuses apply during auto-resolve. Standalone practice uses base AP.

The army badge shows the unit with the most XP on that tile. Ties favor higher base attack power, then higher maximum HP. Hover for its name and rank. The main number counts units and a small red counter marks multiple companies. Select a company on the map to preview its health, strength, territory, wage cost and unit ranks. Recruits receive a regiment number such as 1st Laser or 3rd Sapper. The number stays with the unit across battles and transfers. At 50 XP a Veteran earns a nickname and the Rename option. The blue bar under each unit’s health shows total XP against the next rank threshold and how much more the unit needs. Folded cards and shared tiles highlight the unit closest to promotion. Legendary units keep earning XP at max rank. Veterans and higher ranks show a gold star and their saved name or current battle callsign. Use the arrows to switch between companies on the same tile. Click the company heading to fold the preview.

**Fast skirmishes** is a separate opt-in under **Menu → Realm → Frontier**. It automatically handles a defense against up to three enemies when the forecast shows victory, no units lost, at most five total HP taken and no promotion decisions. You still confirm outgoing attacks. Choose **Resolve & return to map** to skip the report for a qualifying field attack, or command it manually. Camps, village battles and capital assaults keep the battle report. XP and damage persist.

**Attacking** begins when you select a company and click ⚔, or choose **Engage** in the sector panel. Review the movement cost, predicted result and troop losses. **Cancel** leaves movement and agreements intact. **Command battle** opens deployment. You can choose **Auto-resolve** at either step.

**Finishing a battle early** works during attacks, defenses and practice. On your turn, choose **Auto-resolve** above the board to preview additional losses. **Keep playing** or Escape returns to the same turn. **Finish battle** skips to the report with damage, casualties and XP from the entire fight. You still choose promotions. A defeated village joins your realm automatically.

Auto-resolve plays out the tactical fight from your current positions, remaining AP and orders. Both sides move and fire under the same AP, terrain, cover, armor, range, wound and reinforcement rules as manual play. The computer chooses targets and brings in reserves in queue order. It does not activate optional player abilities. Changing formation or swapping reserves updates the prediction. A defeat wipes out the fielded company. If neither side can deal damage or bring in reinforcements for twelve rounds, the sides break contact.

The report shows total HP taken and each hit unit's starting HP, ending HP and damage this battle, including fatal hits. Earlier injuries don't count twice. Units that stay in reserve keep their previous health. Field survivors carry their wounds and combat XP into the next fight. A promotion that raises maximum HP also raises current HP by one. Review damage later under **Realm → Chronicle**. The Marshal uses the same simulation and skips interceptions predicted to lose a unit. Promotion choices from unattended battles wait for the next combat review.

To merge, move two companies onto the same tile and select their shared badge. Choose the company to keep and click **Merge**. The combined army uses that company's commander, keeps the strongest equipment, and inherits the higher movement expenditure. Its new size determines its pace. You can merge after moving. Individual transfers still require two unspent companies.

You can also select a visible rival scout and choose **Attack scout**. A company automatically approaches along an affordable route and spends one move to start the battle. Defeat the scout before it reports Ironhaven's position. Each scout is one individual with 10 HP and the infantry combat profile.

| Unit | HP | AP | Reach | Special rule |
| --- | --- | --- | --- | --- |
| Laser musketeers | 10 | 2 | 1–4 | A volley ends activation. |
| Iron Couriers | 12 | 3 | 1 | Can strike once even at zero AP and reposition with remaining moves. |
| Sappers | 15 | 2 | 1–3 | Resists the Courier damage bonus. Build cover in battle and connected checkpoints on the map. |
| Arc artillery | 8 | 2 | 3–6 | Fires over ruins. Requires two AP. Cannot fire inside its 5×5 blind spot. Deals 6 base damage. Each hit removes one layer of cover after damage. |

**Wall attacks.** Sappers and Arc artillery can breach walls from their first battle. Select either unit, choose a wall marked with a crosshair and confirm **Attack**. One shot clears that tile for the rest of the battle. Normal AP, range and firing restrictions apply. Other units can move or shoot through the gap immediately. Siegecraft grants the unit that destroyed the wall 1 movement AP afterward. Its attack stays spent.

Any friendly or enemy unit between a ranged attacker and its target screens the shot, including artillery fire. Reduce attack power by 25% once, round to the nearest whole point, then apply distance and defenses. The intervening unit takes no damage. Legendary Sharpshooters ignore screening.

In practice you have 200 resources. Musketeers cost 25 each. Couriers, Sappers and artillery cost 30 each. Clockwork Guards cost 35 and Armored Walkers cost 55.

## Research

Sell stored food from **Food** or **Gold**. Local buyers pay 8 gold per lot of 40 food. Visiting caravans pay 20 gold for a single lot. Choose one sale per turn.

Open **Research** for 35 breakthroughs and 10 upgrades across Industry, Military Doctrine, Civilization, Engineering and Lost Technology. The [catalog and play guide](docs/research-mvp.md) lists every prerequisite, cost and effect.

After one breakthrough you can commit to **Cavalry**, **Industry** or **Artillery** in Research. The choice is permanent for that world. Your next project along that path stays available and gains eight extra research points per turn. Other technologies stay open.

- **Discoveries** draws three cards. Specializing encourages follow-ups, while investing across disciplines opens joint projects. Pay 10 gold to keep one random card through redraws. Agriculture stays until completed and Ironsides is an extra choice from turn 10.
- **Upgrades** stay available once unlocked. Studying one uses your research team and keeps your current cards.
- **Lost Technology** stores permanent blueprints from laboratories, anomalies, Automaton camps and captured capitals. Each design needs its blueprint and prerequisite discoveries.
- **Completed** records your discoveries and effects. Expand the atlas to inspect all paths.

Start at zero knowledge and choose a project for free. Each turn adds knowledge production to that project. Some operations spend stored knowledge. Extraction refinements share the research team. Cancellation loses progress and keeps your hand. The Scholar skips saved cards.

**Gold** and **Materials** let you export 40 materials for 10 gold, rising to 25 gold with Commerce. Exports, population transfers and the other actions under **Research → Discoveries → Operations** share one use per turn. You can still sell food separately.

Split companies and develop basic townships from the start. Learn Imperial Railways to move a fresh company between settlements on a working road network. Train Armored Walkers and Clockwork Guards through the Army Assembler once unlocked. The original Walker refit remains available as a separate company-wide option.

Run `node_modules/.bin/vite-node scripts/pacing.ts --research` to compare discovery counts and advanced breakthroughs in 20 matched pairs of 30-turn openings.
