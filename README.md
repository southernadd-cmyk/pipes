# Tideworks

A two-switch pipe puzzle for Benny. Download the repository ZIP, extract it and open index.html in Chrome or Edge. Three.js r160 is included so the game works offline.

## Play

Space cycles through legal directions and actions. Enter confirms the highlighted choice. The two large buttons also work by touch. Held keys do not repeat. Follow the arrow from IN to OUT. Each step lays a straight pipe or bend automatically. Avoid crosses and visit all orange rings in any order. No timer, lives or press combinations.

Undo refunds a move. Hint points to one viable next step, or recommends undoing if you cannot finish from here. Options includes speech for selected actions, sound, motion, restart and a fresh puzzle at the current level. Changing a setting returns the selection to Back. Progress saves locally when browser storage is available. Speech depends on browser voices and does not describe the full board.

## Difficulty plan

| Levels | Grid | Challenge |
| --- | --- | --- |
| 1–3 | 5 × 4 | Straight tutorial, then one obstacle and six spare moves |
| 4–8 | 6 × 5 | One ring, two to four obstacles, four spare moves falling to two |
| 9–16 | 7 × 5 | Second ring from 10, spare moves fall to one at 13 and zero at 16 |
| 17 onward | 7 × 5 | Three rings, up to nine obstacles, shortest route required |

Each new board uses a saved seed. Breadth-first search rejects unsolvable layouts and short routes. The move allowance is based on the shortest valid path. Later levels vary indefinitely within the final band. Individual puzzles vary in difficulty. The aim is to increase planning demand while keeping switch timing unrestricted.

## Checks

Run `node test.cjs` to check 2,000 boards. For physical testing, try a held switch, a wrong turn and Undo, a reload mid-route, and a ring board with motion disabled. Check that the arrow and ring labels are legible at the player's usual viewing distance.

Original graphics and sounds. Three.js licence in THREE-LICENSE.txt.
