# OH NO, PIPES!

**An untimed, endless pipe-routing puzzle for one or two assistive switches.**

[Play OH NO, PIPES!](https://southernadd-cmyk.github.io/pipes/) · [Play through the Switch Game Hub](https://southernadd-cmyk.github.io/switch/)

The challenge is to plan ahead: connect a growing pipe network using an ordered queue, keeping the water flowing through increasingly difficult boards. The water advances on placements rather than a countdown, so the player's scan speed does not cost them moves.

## Switch controls

[Start with one switch](https://southernadd-cmyk.github.io/pipes/?scan=auto) enables and saves Auto Scan. The regular link uses the saved setting, defaulting to two switches. These settings are shared with compatible games on the same origin.

- **Two switches** — Next switch moves the highlight; Select switch chooses. Holding Next is an optional shortcut to go backwards. An empty highlight is a rest step; choosing at that stop does nothing.
- **One switch** — wait for the highlight, then press your switch to choose. Options → Auto Scan changes mode. Scan speed cycles from 1 to 5 seconds and defaults to 2. Switch scanning never advances water.
- **Parking and pause** — when enabled in a compatible Hub, press your switch to resume a parked scan, without selecting a game action. With the optional pause switch enabled, it can freeze or resume scanning; a dotted outline marks the stopped choice.
- **Speech** — use Options to toggle narration and choose a voice. Parking, loop count, brake and speech wait belong in Hub Settings. A separately hosted Hub cannot share settings across origins.
- **Display and keyboard access** — the game responds to the Hub's high-contrast, larger-text, reduced-motion and highlight-colour preferences, and its manifest declares optional conventional keyboard navigation when explicitly selected in the Hub.

See the [Hub accessibility guide](https://github.com/southernadd-cmyk/switch/blob/main/accessibility.md) for switch configuration, shared settings and verification criteria. This game opts in to Hub profile saves and declares four game achievements.

Shared web modules are from [NARBEHOUSE](https://github.com/NARBEHOUSE/Narbehouse.github.io/tree/main/bennyshub/shared) under the [included MIT licence](hub/LICENSE). This is an independent game.

## How to play

Start at the orange arrow. The gold pipe is yours to place. Four more follow in order from left to right. Pick a row, then a column. The gold square previews the piece. Select Back to change rows.

Pipes are fixed. Line up their openings. Build ahead of the flow, park awkward shapes elsewhere or replace a dry piece for 50 points. Wet pipes lock. A cross carries water straight through, and can carry it again on the other axis.

The first water step happens on the placement shown below. Flow advances one section per placement throughout the game, with a two-placement pause at reservoirs. Scanning never moves water. The blue marker shows the next entrance. A gap, wall, edge or wrong opening stops the flow.

| Round | Board | First water step | Target | Blocks |
|---|---|---|---|---|
| 1 | 7 × 5 | 5th placement | 5 pipes | 0 |
| 2 | 8 × 5 | 4th placement | 8 pipes | 3 |
| 3 | 9 × 6 | 3rd placement | 11 pipes | 6 |

From the row choices, select **Board controls → Run water… → Run water now** to finish building and watch the water run. Choose **Keep building** to cancel without running the water. On boards without OUT, a spill after reaching the target clears the round. You have one shared retry in these rounds. Every third round requires both distance and delivery, with no retry. Each new run deals fresh boards.

Round 2 adds two fixed pipes. The blue +2 reservoir holds flow for the next two placements when entered. The gold star is a bonus pipe. Round 3 adds a fixed one-way pipe with a white arrow and two violet openings in the same column. Water can leave at the top and return at the bottom or vice versa. Fill at least the displayed target before entering OUT. Reaching OUT early or spilling anywhere ends the run. Choose **Board controls → Board guide** when available during play to review symbols.

## Tideworks repair station

The latest interface keeps the metallic pipe board while presenting the distance and pressure gauges, five-piece feed rack, work order and switch actions as one repair station. On supported tall-phone layouts the feed and instrument display use the full width, with the piece to place marked in the brass socket and upcoming pieces in order. High contrast, enlarged text and explicit keyboard mode retain their supported layouts. The interface does not change the rules, placement actions, scan sequence or water timing; there is no projected-flow mechanic.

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

**Physical switch testing — 14 December 2026:** The developer tested the game using physical switch devices and reported that it works. The exact hardware models, browser, scan modes and individual speech/acceptance checks were not recorded. This confirms reported physical switch operation, not full Hub acceptance or a complete nonvisual playthrough.

Options offers speech for choices, sound and reduced motion. Inspect board reads individual tiles on demand. This edition uses a separate local save from the previous route puzzle. Play offline with a verified download from the Switch Game Hub, or by extracting the repository ZIP and opening index.html. Offline narration uses a temporarily available local browser voice; where no local voice is available scanning and visible instructions remain usable. The Help action shows its request on screen if speaking offline cannot be confirmed. The download and save remain separate. Three.js r160 is bundled with its licence. Canvas provides a fallback without WebGL.

Run `node test.cjs` to replay 6,000 generated solutions and check crossing and locking rules. Each deal starts with a legal route, with the matching pieces shuffled in batches small enough to beat the advancing water. Later rounds include an extra piece to park. The solution is only used for testing.

## Undo and accessibility

Wait for or move the highlight to **Undo placement**, then select it, or tap **Undo**. Repeat to step back through the current round. A placement that causes a spill can be undone from its result. Confirming **Run water** or leaving the round ends Undo history.

If you still have Undo on the results screen, leaving the round asks for confirmation. Choose **Back to result** to keep your moves. Reloading during confirmation also keeps your result. After a confirmed Run water, there is no further Undo warning.

See the [Benny’s Hub accessibility audit](ACCESSIBILITY-AUDIT.md) for tested behaviour, known gaps and remaining device checks.

## Learning the controls

How to play is the first choice until you complete practice. Start game then moves to the top. Choose **How to play** on the title screen for an untimed practice board. Follow the dashed square from the inlet through one straight and two bends. Choosing a wrong tile gives a hint and another try. Practice water advances immediately so each connection is visible. Choose **Instructions** for the ten-page reference or **Leave practice** to return.

During a game, cycle past the rows to **Board controls → How to play**. You can read the instructions or practise without changing your real queue, water, Undo history, scores or spare. Reloading during practice returns to the underlying screen. Each new board announces its target once with speech enabled. The number stays visible throughout.

## Inspecting a board

During row selection choose **Board controls → Inspect board**. Read the flow position and next cell, hear the five-piece queue, check the round target, review special tiles or browse every row and column. The selection marker identifies the inspected tile. Select a tile for details, then choose Repeat, Back or Return to game. Inspection does not change the board. Turn on Speech in Options to hear the descriptions. A native row-and-column board table also supports screen-reader navigation outside the switch cycle.

### Pause and assistance

Select **Board controls → Pause** while choosing a row. Continue returns to the same board. Options changes narration, scanning, sound and motion. Restart game and Main menu require confirmation. Embedded games also offer **Exit game…** with a confirmation to return to the Hub.

**I Need Help** asks aloud twice, even with narration off. It uses the shared communication speaker when available and otherwise requests browser speech. This relies on working audio and someone within earshot. It sends no alert. Select again to repeat.

### Graphics quality

In Options, select **Graphics** to cycle through Use Hub setting, High, Standard and Low. The selection is saved locally. High and Standard keep the original water resolution up to twice the CSS dimensions. Low caps the water layer at 921,600 pixels while keeping the controls, pipe artwork and scan highlight sharp. The resolution changes immediately. If you hear “full change next launch”, antialiasing will update when the game next opens. The static fallback works without WebGL.

### Tablet close-up

When both screen dimensions are at least 600 CSS pixels, choosing a column or inspecting a tile shows a 96-pixel close-up beside the choice. White corners mark the tile on the board. The close-up shows the proposed pipe during placement and the existing tile during inspection. Read the row, column and Wet indicator below the choice. Moving the highlight never places a pipe.

### Mouse and touch

Tap a title choice directly or select the highlighted action in the choice bar. Tap an open board square to place the current pipe, including replacements. During a column scan only the chosen row accepts taps. Inspect rows uses the same gesture to read a tile without placing anything. In Auto Scan, hold Brake to freeze the highlight and release to resume after a full interval. A short tap toggles the brake.

### Options and progress

Open Options on the title screen or through Pause. Select a setting with the switches or tap it directly. The panel shows speech, voice, graphics, motion, Auto Scan, scan speed, sound effects, Reset progress and Back.

**Reset progress** asks before erasing the current run, Undo history, tutorial completion, local scores, and saved Waterworks jobs and medals. Select **Back to options** to cancel. Reloading before confirmation also cancels. Your speech, scan, sound, graphics and motion preferences stay unchanged.

### Finding special tiles

During row selection, choose **Board controls → Inspect board → Special tiles**. Choose the inlet and outlet, fixed pipes, portals or obstacles. Only groups present on this board appear. Obstacles are listed in board order, up to five per group. Back returns to the group you chose. Inspecting a tile leaves the queue and water unchanged.

### First appearances

New board mechanics are introduced automatically before placing pipes. Each explanation stays visible and is spoken using the shared narration setting. Continue and Repeat explanation use the normal switch scan. Water does not advance. Acknowledged features are remembered across runs and reloads; Reset progress clears them.

### Individual hub profiles
When launched by a compatible hub using profile saves v1, current puzzles, Undo history, scores, saved Waterworks jobs and medals, practice and game options are stored separately for that player. Existing standalone progress remains under its original key. A new profile starts fresh; no existing save is copied without permission. Reset progress affects the current player's records only. Shared scan and speech preferences are still managed by the host.

### Waterworks contracts

Choose **Waterworks** on the title screen. Each job has a fixed deal and unlimited retries. **Double back** requires six filled sections and water through both channels of one cross. **Spring water** requires eight filled sections, the reservoir and the gold pipe. **Port authority** requires eleven filled sections, the one-way pipe and delivery to OUT. Select **More contracts** for three further jobs: **Street repairs** (seven filled sections around obstacles, without replacing a pipe), **Over the edge** (thirteen filled sections including a journey through the violet portals), and **All stations** (fourteen filled sections via reservoir, gold and one-way pipe before reaching OUT).

Finish the job for Bronze. Each replacement and each unused player pipe counts as one wasted pipe. In Double back and Street repairs, waste at most one for Silver or none for Gold. In the other four jobs, waste at most two for Silver or one for Gold. Street repairs also forbids replacements at any medal level. There is no timer or Undo penalty. Confirm leaving a result to keep its medal if Undo is still available.

Use **Board controls → Pause → Save and leave** to set a job aside. Each job keeps its own board, Undo history and best medal for the current profile. Contract results stay separate from Endless scores and Hub achievements.

When water stops, the result identifies the actual stopping point and explains what happened. Inspect board gives the direction of entry for one-way pipes and explains reservoir, cross and star effects.
