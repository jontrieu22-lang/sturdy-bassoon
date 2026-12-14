# Automata cyborg units

Automata is the existing neutral machine faction. Its camps and roaming parties now use these six cyborg identities. Rogue camps and the separate Raiders force remain human.

| Automata unit | Existing combat role | HP | Human HP | Base attack |
| --- | --- | ---: | ---: | ---: |
| Rivet Jack | Laser musketeers | 7 | 10 | 4 |
| Stitcher | Sappers | 11 | 15 | 4 |
| Pallbearer | Sappers | 11 | 15 | 4 |
| Choir Spine | Laser musketeers | 7 | 10 | 4 |
| Crackjaw | Iron Couriers | 8 | 12 | 4 |
| The Foreclosed | Arc artillery | 6 | 8 | 6 |

HP is 70% of the corresponding human role, rounded to the nearest point. Attack, AP, movement, range, armor and existing role abilities are unchanged. Wound penalties use the chassis's own maximum HP, so a healthy Rivet Jack fires at full strength. Stitcher has no extra healing ability and Choir Spine has no extra damage aura.

Small parties draw a deterministic selection from the roster; a six-unit party has all six. Existing faction behavior, camp bounties, raid timing and manpower are unchanged. Unit identities and wounds survive reinforcements, retreat, re-engagement and reload. Older saves retain their existing roles and receive a matching chassis with proportionately reduced HP once.

The roster panel shows character portraits cropped from the original concept sheet. The sheet's original faction heading is not displayed; the in-game faction remains Automata.

## Playtest

Open [the Automata drill](https://sturdy-bassoon-git-dev-digital-carnival.vercel.app/?battle=automata). Choose a company, deploy and fight all six chassis. This route does not read or overwrite campaign saves. Continuing to another practice battle keeps the Automata opponent.

Run `node_modules/.bin/vite-node scripts/check-automata.ts` for a paired combat comparison: six player musketeers against the six Automata roles on 28 identical seeded maps, then repeat with human HP. Both sides use the game's auto-resolve tactics and normal combat rules. Current results: musketeers win 27/28 against reduced-HP Automata and 6/28 against the same roles at human HP. Average player losses are 2.32 versus 5.46 units. This checks the effect of the HP change; it is not a prediction of every manual encounter or camp composition.

`tests/automata.test.ts` covers faction assignment, HP and attack profiles, camp attacks, settlement defense, reinforcements, wounded survivors, legacy saves, auto-resolve parity and practice continuation.
