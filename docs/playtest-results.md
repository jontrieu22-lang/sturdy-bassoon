# Steel and Alloy · First 30 turns playtest

## Scope

The reference for this implementation is the seeded run from the source snapshot at `fb310c3`, including the four new combat districts. It predates the health correction. The review of `07a294c` used different tactical maps. Compare like-for-like runs here.

Run `npm run --silent benchmark > /tmp/results.json` and `python3 scripts/summary.py /tmp/results.json`. Results include build, seed, opening, project choices, balances, output, territory, troop counts, surviving veterans and milestone snapshots. Supply `WORLDS=1` for a short replay. Each opening uses the same sequence of seeds. A run ends on defeat or at the beginning of turn 50.

The figures below predate automatic village capture. The current benchmark sends companies to attack village defenders and tracks patrol victories separately.

## Automated findings

The integrated run at `eac548f` exercised seven opening policies over 30 seeds, through turn 50. The final pass at `c00393b` restored conservative Steward caps and reran the affected council policies. Both builds used the same simulator decisions. A one-seed replay matched the five unaffected policies, and all 120 battle results repeated. No human playtest outcomes are inferred.

| Opening | Median buildings at turn 20 | Worlds standing at turn 50 |
|---|---:|---:|
| Idle | 0 | 0/30 |
| Council, default scouting | 5 | 0/30 |
| Council, assigned defender and automatic combat | 4 | 13/30 |
| Builder with periodic home recruitment | 4 | 23/30 |
| Trader with guards and no truces | 4 | 0/30 |
| Trader with guards and truces when challenged | 4 | 30/30 |
| Military with recruitment every five turns | 5 | 30/30 |

- The baseline builder completed all seven capital buildings by turn 20 in 30/30 worlds. After tuning, no builder did. The median builder still explored only 45 tiles and held 1,135 materials. Check whether expeditions are worth the diversion.
- Defense orders secured Hearth in 30/30 runs. The default scouting setting still leaves defense to the player. Confirm that players can find company assignment and the separate consent checkbox.
- All builder, trading and military runs saw a rival objective by turn 20. The trader comparison suggests repeated truces may be too reliable. Try a human trading game before changing prices or pact duration.

### Combat

Each trial used a 200-point cap, Wedge formation, three seeds per new open district and twelve Ironbridge seeds. Rosters vary in unit count and unspent resources. The bot prioritizes immediate damage and kills. It never builds cover, uses research abilities or withdraws after a charge.

| Roster | Initial wins | Correct HP and wound scaling | With Sapper counter |
|---|---:|---:|---:|
| Iron Couriers | 20 | 16 | 16 |
| Musketeers | 19 | 13 | 13 |
| Sapper-heavy | 0 | 1 | 12 |
| Mixed | 4 | 0 | 2 |
| Artillery-heavy | 11 | 0 | 0 |

The Sapper now cancels the charge multiplier. At full health, an ordinary Courier deals three damage against a Sapper on open ground, compared with six against an unarmored target. The mixed and artillery results warrant human trials, especially with screening and different deployments. The tactical balance milestone remains open.

### Browser checks

Chromium checks covered starting a Workshop, selecting research, the Hearth warning, hiring guards at 390 px wide, assigning a defense company and enabling a low-risk intercept on desktop. Both practice routes accepted a custom four-unit roster and started a battle. Unit tests cover save migration, blockades, spending caps, forecast damage, occupation recovery and replay after reload.

## Human sessions still needed

Run five fresh worlds without coaching. Keep the dev build fixed during a batch. Let the player choose their own goal. Do not require them to fight or spend money at Hearth. Record the first point where they stall and the decision that gets them moving again. Avoid telling them the benchmark results before play.

| Session | Build and seed | T3 can act | T5 chosen goal | T10 tradeoff | T15 attachment | T20 response to rival | Chose T31 | First point of confusion |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |

Check for four independent starts and three voluntary continuations. Ask players what they would do differently on a second map. Follow up with mixed companies and artillery in open practice and Ironbridge. Record use of deployment, charge withdrawal, firing distance and Sapper cover before changing balance again.
