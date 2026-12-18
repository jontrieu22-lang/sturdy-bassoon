# Steel and Alloy — The first 30 turns

**Status** · Implemented on dev for playtesting. See the [balance review and remaining playtests](playtest-results.md). Human playtest targets are still open.

**Village update** · Conquest now claims villages automatically. The trade, protection and blockade options in the original playtest below have been retired. Automata patrols guard deposits and still award salvage.

**Goal** · By turn 30, players can tell a story about a place they chose to protect, an army they care about, or an opportunity they gave up. They have a reason to take turn 31.

Keep the sandbox open-ended. Turn numbers are observation points for designers. The player gets no mandatory quest order, scripted invasion schedule or victory deadline.

## Delivery order

| Milestone | Owner | Depends on | Playable outcome |
|---|---|---|---|
| 0 · Baseline | Strategy + combat | Current builds | Repeatable comparisons across worlds and battles |
| 1A · Combat reliability | Combat branch | 0 | Trustworthy health, forecasts and casualty reports |
| 1B · Hearth prototype | Strategy on dev | 0 | A nearby threat with several viable responses |
| 2 · Economy and research | Strategy on dev | 1B playtest | A reason to choose between two worthwhile investments |
| 3 · Townships and rivals | Strategy on dev | 2 | Places worth developing and reasons to defend them |
| 4 · Delegation | Strategy on dev | 1A, 3 | Commanders can delegate routine work without surrendering control |
| 5 · Integrated playtest | Both | 1A–4 | Decide what to ship, retune or remove |

The benchmark, combat corrections, balance pass and Hearth prototype have separate commits. Use the prototype at `ecb27a8` to compare the encounter before the economy changes.

## 0 · Capture a reproducible baseline

- [x] Check in a seeded simulation runner and record the build, seeds, decisions and settings with results. Use at least 30 varied seeds and the same worlds for each comparison. Run through turn 50 to catch delayed failure.
- [x] Compare idle, all advisors on, builder, explorer/trader and military openings. Record turns 5, 10, 20, 30 and 50. Track spendable balances and net flows, construction, discoveries, explored hexes, territory, combat, surviving veterans, first damage and defeat. Report medians and outliers.
- [x] For battles, hold terrain, budget and formation constant across rosters. Record unit count, unused budget, HP, rounds, losses and win rate. Test both practice routes and the four district layouts on the combat branch. Include human play because the original bot underuses terrain and special abilities.

**Reference from the review.** Across 28 worlds, the builder finished all seven capital buildings by turn 20 in every run, with a median of 46 explored hexes out of 2,500. Idle Ironhaven first took damage on median turn 31 and fell on median turn 35. Default automation produced the same defeat turn in 26 paired runs. Use these results as a baseline for comparison.

**Exit** · Replaying a seed and action sequence reproduces the same results. Explain discrepancies with the review before using the new baseline.

## 1A · Combat handoff

Primary files include `battle.ts`, `roster.ts`, `experience.ts`, `Battlefield.tsx` and `BattleReport.tsx` under `src/`.

- [x] Fix practice recruitment first. Reusing a deployment slot can assign the previous role's HP. Test every role swap, refund, reorder and repeat battle. A fresh Sapper starts at 15/15 and Arc artillery at 8/8. Preserve actual campaign wounds.
- [x] Prototype injury scaling for both sides. Start with 100% base output at full health and about 60% at half health, before defenses and rounding. Use current maximum HP including rank bonuses. Avoid charging twice for the same casualties. Document how strategic auto-resolution estimates wounded strength.
- [x] Use one damage calculation for previews, AI evaluation and resolution. Test cover, elevation, armor, range, veteran bonuses and minimum damage. Verify XP, names, wounds and promotions survive merging, healing and saving.
- [ ] Rerun the five original rosters after each change. Cavalry won 22 of 24 initial trials and Sapper-heavy forces won none. Test approach lanes, mixed formations and Sapper construction with human players before adjusting costs or bonuses. Preserve the Courier's full-move strike and withdrawal.

**Exit** · Forecast and applied damage agree across fixtures. No invalid starting health. Investigate any roster winning over 80% across multiple layouts. Document at least one effective response to cavalry and one situation where bringing a Sapper changes the outcome.

## 1B · Make the first frontier decision matter

Primary files include `campaign.ts`, `CampaignPanel.tsx`, `Map.tsx` and `Treasury.tsx`.

- [x] Extend the existing Automata patrol near a village. Trigger only when a reachable patrol threatens a real deposit or trade link. Use Hearth as the example. Show one map marker with what is at stake, the affected income, time to impact and a way to focus the map.
- [x] Offer direct intervention, paid local protection and deliberate inaction. Show each cost and consequence before committing. Add Marshal delegation in milestone 4. Keep normal village trade, raiding, subjugation and annexation available where valid.
- [x] Prototype a three-turn warning. A victory gives salvage and opens or restores eligible trade. Paid protection maintains access without battle rewards. Ignoring the patrol suspends the threatened benefit while the threat persists. Clearing it later restores access. Buying ordinary trade alone cannot bypass the blockade.
- [x] Show the aftermath together in one report, including income change, wounds, XP and a link to the affected company or village. Reuse this pattern later for contested labs, foundries and roads.

**Exit** · Replay one seed three ways and compare outcomes. Each response has a distinct benefit or opportunity cost. Verify no duplicate rewards, unreachable objectives, stale warnings after ownership changes, or lost state on reload. A player can decline and still pursue a viable peaceful opening.

## 2 · Give spending and research consequences

Primary files include `game.ts`, `campaign.ts`, `tax.ts`, `research.ts`, `CityProduction.tsx` and `ResearchPanel.tsx`.

- [x] Audit the existing ledger before adjusting rates. Reconcile displayed and actual balances after taxes, wages, administration, checkpoints, roads and council spending. Preview the next-turn impact of recruiting or expanding.
- [x] Tune one lever per trial. Start with capital production costs and later building prerequisites, then test army supply and settlement upkeep. Keep the three opening building paths and early access to useful actions. Avoid creating empty turns by slowing everything equally.
- [x] Keep gold for recruitment, upkeep, diplomacy and saving a card. Food supports growth and armies. Materials fund construction, infrastructure and advanced units. Knowledge alone progresses research from zero.
- [x] Connect randomized research offers to visible opportunities. Show what a discovery enables locally, such as connecting a particular town or recruiting Couriers. Preserve cost-only previews, completed research history and protection against unlucky draws.

**Exit** · In matched runs, fewer than half of builders complete all seven capital buildings by turn 20. Check that players still have useful actions while building and can recover from a deficit. Across three contrasting maps, observe at least two different opening investments chosen for map-specific reasons. Reject slower pacing that only increases waiting.

## 3 · Give settlements identities and rivals ambitions

- [x] In `towns.ts`, `townCity.ts` and `TownPanel.tsx`, show specialization eligibility and projected gains before annexation or expensive township development. Keep Breadbasket, Manufacturing, Research and Rail junction. Add Garrison as a fifth option for 1 extra HP of healing per visiting wounded unit each turn. Preserve existing save IDs.
- [x] Make connected, disrupted and restored roads visibly affect income and supply. Show exactly which benefits are lost. Keep unclaimed neutral villages small and static.
- [x] Extend existing rival goals in `campaign.ts`. Redridge pursues territory and checkpoints, Brasswatch competes for trade and villages, and Cinderhold targets industry and laboratories. Give each a recognizable force composition using existing units.
- [x] Telegraph actions through visible scouts, border changes and reports. Allow interception, defense, negotiation or withdrawal. Respect fog, truces and travel time. Give warning before a capital emergency.

**Exit** · Test all five specialties, a severed and repaired road, and each rival's preferred action. In a majority of active test worlds, a rival visibly competes for something relevant by turn 20. A player who responds in time can change the outcome.

## 4 · Let the player delegate

- [x] Extend the existing council in `game.ts` and `CouncilPanel.tsx`. Keep Off, Advise, Automate, skip, manual overrides, one order per leader and the existing resolution order. Add gold caps and reserves to any new paid order.
- [x] **Marshal** · Keep scouting available. Add defense, replenishment and interception using explicitly assigned companies. Require separate opt-in for automatic combat. Surface high-risk encounters for player review.
- [x] **Steward** · Develop towns, connect roads and maintain the chosen food, materials or gold reserve. Explain skipped investments.
- [x] **Scholar** · Tie discovery priorities to visible opportunities and recommend Pioneer investigations. Prevent conflicting Pioneer orders with the Marshal.
- [x] Show one end-turn summary of actions, spending, outcomes and blocked orders. Never retask a unit already committed manually.

**Exit** · With delegation off, manual outcomes are unchanged. Verify spending limits and no double orders. Compare against idle on matched seeds. Require a measurable improvement in threatened routes protected or capital survival, and confirm that players can override a proposed action.

## 5 · Playtest and release decision

Run five uncoached first-time sessions on fresh saves. Observe before offering help. Record what players actually do and ask what they intend to do next.

| Turn | Look for |
|---|---|
| 3 | Can explain how to build, move and start research |
| 5 | Has identified something worth pursuing |
| 10 | Can explain a choice and what it cost |
| 15 | Cares about a specific unit, village or route |
| 20 | Has noticed a rival and considered a response |
| 30 | Can state a personal goal and chooses whether to continue |

**Proposed release bar** · At least four of five start without coaching, and three of five voluntarily continue beyond turn 30. Treat this as a small qualitative check. Review stalled turns, dominant openings and unexpected losses alongside the simulations. If players lose interest, revisit the earliest missed decision before adding features.

For each implementation milestone, run `npm test` and `npm run build`. Verify older saves, mid-event reloads, narrow screens and the dev preview routes `/?fresh=1`, `/?battle=1` and `/?battle=2`. Record findings with the tested commit. Keep production promotion subject to release approval.

**Deferred** · Additional unit classes, larger maps, new currencies, advanced diplomacy, conversational AI, scripted campaigns and major visual overhauls.
