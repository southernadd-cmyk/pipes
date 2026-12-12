# Tideworks

[Play the three-round switch game](https://southernadd-cmyk.github.io/pipes/)

Use Space to cycle and Enter to confirm. On touchscreens use the two buttons. There is no clock and holding a key does not repeat a move.

## How to play

Start at the orange arrow. The gold pipe is yours to place. Four more follow in order from left to right. Pick a row, then a column. The gold square previews the piece. Select Back to change rows.

Pipes are fixed. Line up their openings. Build ahead of the flow, park awkward shapes elsewhere or replace a dry piece for 50 points. Wet pipes lock. A cross carries water straight through, and can carry it again on the other axis.

The first water step happens on the placement shown below. Every later placement pushes water through one more tile. The blue marker shows the next entrance. A gap, wall, edge or wrong opening stops the flow.

| Round | Board | First water step | Target | Blocks |
|---|---|---|---|---|
| 1 | 7 × 5 | 5th placement | 5 pipes | 0 |
| 2 | 8 × 5 | 4th placement | 8 pipes | 3 |
| 3 | 9 × 6 | 3rd placement | 11 pipes | 6 |

Select Run water from the row choices to finish building and watch the water run. A spill after reaching the target clears the round. Fall short and use your one spare to replay the same deal, or end the game. Each new run deals fresh boards.

Bank 100 per filled section, 250 extra for crossing a pipe twice and 500 for clearing a round. Only cleared rounds count towards your best score.

## Access and testing

Options offers speech for choices, sound and reduced motion. Speech does not describe the complete board. This edition uses a separate local save from the previous route puzzle. Play offline by extracting the repository ZIP and opening index.html. Three.js r160 is bundled with its licence. Canvas provides a fallback without WebGL.

Run `node test.cjs` to replay 3,000 generated solutions and check crossing and locking rules. Each deal starts with a legal route, with the matching pieces shuffled in batches small enough to beat the advancing water. Later rounds include an extra piece to park. The solution is only used for testing.

## Proposed level variety

Keep a run to three rounds. Introduce one new decision at a time, with a switch-readable briefing and a practice diagram. These changes are planned.

| Round | Board family | Player decision | Generator check |
|---|---|---|---|
| 1 | Pump house | Follow a straight opening or take a bend towards an optional brass bonus valve. | Supply a first piece that fits. Prove a basic win and a separate bonus route. |
| 2 | Canal locks | Use one of two gaps in a wall. One gap leads to a reservoir that buys two placements. | Keep both approaches open and simulate the delay exactly once. |
| 2 | Salvage yard | Connect to a short fixed pipe assembly or build around it. | Place the assembly on a legal route and keep it out of the first two moves. |
| 3 | Switchback | Route back through a crossing to collect a double-flow bonus. | Deal the cross early enough and verify both axes independently. |
| 3 | Harbour outlet | Reach a marked drain after filling the target number of sections. | Check distance and outlet arrival together under the actual queue and flow rules. |

Start with the optional valve and the two-gap wall. Playtest those before making outlet arrival compulsory. Alternate board families between runs, retain the same deal on retry and vary inlet position and orientation. Use symbols and spoken labels for special tiles. Keep scans untimed and skip locked cells. Test at least 1,000 deals per family using the live move rules. Compare switch presses per placement, first-try clears and unused board space with the current build before increasing difficulty.
