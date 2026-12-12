# Tideworks

[Play the endless switch game](https://southernadd-cmyk.github.io/pipes/)

Use Space to cycle and Enter to confirm. On touchscreens use the two buttons. There is no clock and holding a key does not repeat a move.

## How to play

Start at the orange arrow. The gold pipe is yours to place. Four more follow in order from left to right. Pick a row, then a column. The gold square previews the piece. Select Back to change rows.

Pipes are fixed. Line up their openings. Build ahead of the flow, park awkward shapes elsewhere or replace a dry piece for 50 points. Wet pipes lock. A cross carries water straight through, and can carry it again on the other axis.

The first water step happens on the placement shown below. Flow advances one section per placement throughout the game, with a two-placement pause at reservoirs. Scanning never moves water. The blue marker shows the next entrance. A gap, wall, edge or wrong opening stops the flow.

| Round | Board | First water step | Target | Blocks |
|---|---|---|---|---|
| 1 | 7 × 5 | 5th placement | 5 pipes | 0 |
| 2 | 8 × 5 | 4th placement | 8 pipes | 3 |
| 3 | 9 × 6 | 3rd placement | 11 pipes | 6 |

Select Run water from the row choices to finish building and watch the water run. On boards without OUT, a spill after reaching the target clears the round. You have one shared retry in these rounds. Every third round requires both distance and delivery, with no retry. Each new run deals fresh boards.

Round 2 adds two fixed pipes. The blue +2 reservoir holds flow for the next two placements when entered. The gold star is a bonus pipe. Round 3 adds a fixed one-way pipe with a white arrow and two violet openings in the same column. Water can leave at the top and return at the bottom or vice versa. Fill at least the displayed target before entering OUT. Reaching OUT early or spilling anywhere ends the run. Choose Board guide during play to review symbols.

## Endless rounds

Choose Next round after any clear. Boards continue at 9 × 6, adding one to the target up to 16 and one obstacle up to 10. Later boards rotate between reservoir puzzles, wrap and one-way puzzles, and outlet challenges. The queue and route are generated for each round.

## Local high scores

Choose High scores from the title or round result. The top ten runs are ranked by points, then rounds cleared. Each clear updates one entry for that run. The date is the last clear. Scores stay in this browser on this device. Clearing site data removes them. An earlier personal best is retained without an invented round or date.

Scoring values for this edition

| Event | Points |
|---|---:|
| Filled section | 100 |
| Each section above target | +50 |
| Second pass through a cross | +250 |
| Fifth double crossing in a round | +2,500 |
| Reservoir | +300 |
| Gold pipe | +500 |
| Round clear | +500 |
| Replacement or unused player pipe at finish | −50 each |

Choose Score details at the end of a round for the breakdown. Only cleared rounds count towards your best score.

## Access and testing

Options offers speech for choices, sound and reduced motion. Speech does not describe the complete board. This edition uses a separate local save from the previous route puzzle. Play offline by extracting the repository ZIP and opening index.html. Three.js r160 is bundled with its licence. Canvas provides a fallback without WebGL.

Run `node test.cjs` to replay 6,000 generated solutions and check crossing and locking rules. Each deal starts with a legal route, with the matching pieces shuffled in batches small enough to beat the advancing water. Later rounds include an extra piece to park. The solution is only used for testing.

## Undo and accessibility

Cycle to **Undo placement** with Space and press Enter, or tap **Undo**. Repeat to step back through the current round. A placement that causes a spill can be undone from its result. Confirming **Run water** or leaving the round ends Undo history.

See the [Benny’s Hub accessibility audit](ACCESSIBILITY-AUDIT.md) for tested behaviour, known gaps and remaining device checks.
