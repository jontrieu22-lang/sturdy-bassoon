# Economy playtest

Eight scripted policies played the same 100 seeded worlds. Each ran until the start of turn 50 or the loss of Ironhaven. Balances are medians at the start of turn 20, before that turn's purchases. The township metric counts the first turn that starts with the opening village developed.

| Policy | Gold | Materials | Food | Township by turn 20 | Survived to turn 50 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Settlement first | 36.5 | 400 | 354.5 | 97 | 81 |
| Military | 65.5 | 259.5 | 534.5 | 0 | 93 |
| Builder | 96.5 | 434.5 | 484.5 | 0 | 9 |
| Diplomacy | 61.5 | 555 | 492.5 | 0 | 65 |
| Trader | 186.5 | 455 | 487 | 23 | 0 |
| Automated defense | 83 | 258.5 | 489.5 | 0 | 54 |
| Default automation | 242 | 648.5 | 497.5 | 0 | 0 |
| Idle | 194 | 762 | 387 | 0 | 0 |

## What changed

The settlement policy returns Company 1 to Ironhaven, pays for guards, limits extraction to materials, and defers expensive capital projects and new units until it develops the village. With peaceful annexation at 110 gold, 75 worlds had a township by turn 20. At 80 gold that rose to 97, and the median first township moved from turn 20 to turn 18. This left a median 36.5 gold on turn 20, below the suggested 50–200 range. The diplomatic policy often spent the same money on truces and typically had its first township on turn 27.

The military and builder medians fall inside the initial 150–500 materials and 50–200 gold ranges. Saving money alone was insufficient to survive. The trader script never recruits extra companies or buys truces. The builder ignores the early blockade. Default automation explores without assigning a defender. These fixed behaviors limit what survival rates can tell us about human play. The scripts do not command tactical battles, adapt to casualties or pursue landmarks. Recovery times after a human player's defeat still need playtesting.

## Reproduce

```sh
ONLY=world WORLDS=100 npm run --silent benchmark > /tmp/economy.json
python3 scripts/summary.py /tmp/economy.json
```

Set `STYLES=settler,military` to run just those two policies. In a fresh game, select Gold, save for a Township and add a Musketeer in the Army Assembler. Check the two-turn delay, the truce warning and the projected wage change. Verify that a council order leaves the saved amount intact. Then try a manual purchase and compare the next Treasury estimate.
