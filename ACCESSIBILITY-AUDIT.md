# Tideworks accessibility audit

12 December 2026 · Standalone web game · **Not ready for Hub acceptance**

Reviewed against [Building for Benny’s Hub](https://github.com/NARBEHOUSE/Narbehouse.github.io/blob/main/bennyshub/ACCESSIBILITY.md), GitHub file blob `856908df5fba33827ce69028eec11fb72cb0a488`. The earlier Switch Edition and Switch Cab hardware results do not apply to Tideworks. This is an implementation review and automated browser test, without certification or endorsement.

## What a player can do today

Space cycles and Enter selects. There is no deadline while choosing. Undo placement appears in the scan after the available rows or columns, and on a result caused by a placement. The visible Undo button also works directly. Undo returns to the previous row and restores the pipe, queue, water, reservoir, crossed sections, penalties, total, best and local rankings. It does not consume the spare. It can be repeated within the round, including after reload. Existing saves cannot undo placements made before this update.

Confirming Run water commits the layout. Undo stops there, and also at a new round, retry or exit. Waiting while a selection is highlighted never advances the water. A player with only one switch cannot independently scan the choices.

## State inventory for §4

| Classification | States | Expected behaviour |
|---|---|---|
| Choice | Title, both instruction screens, high scores and rank pages, options, board guide, quit and run-water confirmations, results and score details | Use the full Hub choice scan. |
| Choice | Row and column scans, placement, replacement, Undo and navigation | The board waits indefinitely. Water animation is decorative. No timing exemption applies. |
| Mechanic | Confirmed final flush until result | Water advances without user input. Preserve its pace and suppress scan actions. Return ownership at the result. |
| Transition | Automatic save restore, resize, mode changes | Restore identity, consume stale releases and prevent unintended selections. |

## Findings and priorities

| Priority | Requirement | Result and evidence | Acceptance check |
|---|---|---|---|
| P0 | §§2–4 Independent access | **Fail.** Two-key navigation works. There is no Enter-only Auto Scan or 1–5 second speed selector. | Complete a run, settings change, undo, retry and results using only Enter at each interval. |
| P0 | §§4, 10 Rest, brake and speech wait | **Fail.** Title opens on Start game. The row scan preselects a playable row. No recurring silent blank, parked status, loop counting, brake or speech wait. | Verify both directions through blank, inert Enter, selected parking, 1–3 complete loops, brake on/off and bounded speech completion. |
| P0 | §§4, 11 Input ownership | **Fail.** Input uses keydown and ignores repeats. Space moved to How to play before release. No reverse hold, sensitivity manager or blur/cancellation protocol. | Test short releases, rejected key pairs, held reverse, focus loss and releases crossing a transition. Preserve the brake exception. |
| P0 | §§5, 7, 9 Speech and assistance | **Partial.** Local optional speech reads selections. It cannot describe the full board, queue, legal connections or all hazards. No voice selection, shared speech lifecycle or communication-speaker Help. | Add switch-readable board inspection and meaningful labels, outcomes and errors. Verify Help with game speech off and the designated speaker. |
| P1 | §4 Focus identity | **Partial.** Back from columns now restores its row. Toggling Sound returned to Back in Chromium. Several nested returns reset the index. | Store stable IDs per screen, retain the toggled choice, restore parent focus and clear removed selections. |
| P1 | §§5–7 Hub integration | **Fail.** Local settings only. No Hub scan or voice managers, launch/return integration, central settings updates or Hub exit. The standalone origin cannot directly read Hub storage. | Test a supported same-origin Hub build and approved message transport. Keep parking, loop, brake and speech-wait controls central. |
| P1 | §§5, 11 Audio compatibility | **Fail for desktop readiness.** The game creates a Web Audio AudioContext. The guide identifies an Electron renderer risk. No SafeAudio or iOS audio integration. | Migrate sound to the supported audio path and exercise desktop and iOS playback. |
| P1 | §7 Menus, saves and confirmations | **Partial.** Instructions, options in play, local resume, score history, confirmed End game and Run water are present. No standard Pause, Restart, Help, Hub exit or confirmed reset. Auto-resume bypasses the title. A result can discard remaining Undo history on leaving. | Test all return routes, cancellation and save continuity. Add accessible pause and deliberate confirmation for irreversible changes. |
| P1 | §9 Visual access | **Partial.** Tablet footer buttons measured at least 64 px tall. Gold highlighting, labels and the choice pointer help. Dense 9 × 6 cells can be smaller than 64 px. The wrap marker needs a non-colour explanation and direct board review. | Check contrast, target dimensions, scan emphasis and long labels on target hardware with the player. |
| P1 | Graphics quality appendix | **Fail.** WebGL, static fallback and reduced motion exist. No shared graphics resolver, device override or spoken resolved quality. | Implement the [graphics contract](https://github.com/NARBEHOUSE/Narbehouse.github.io/blob/main/docs/development/GRAPHICS-QUALITY.md) and test profiles without restarting play. |
| P2 | §§1, 8, 9 Choice design | **Pass for untimed two-key decisions.** No drag, chord, reflex or required sustained input. No Tideworks-specific exception in §8. | Preserve switch-only Undo and constant flow during scan changes. |
| Release | §§10–13 Acceptance and attribution | **Open.** Browser simulation only. No Hub assets or shared modules added here. Keep the Three.js notice and check licences when integrating modules. | Record device, browser, switch configuration, speech output and an intended player’s complete playthrough. |

## Reproducing the checks

Run `node test.cjs` for procedural deals and flow rules. With Python Playwright and Chromium installed, run `python test_access.py`. Set CHROME_BIN for a custom executable. The browser script prints current scan gaps and asserts Undo behaviour. Passing it does not mean the Hub checklist passes.

Chromium tests used simulated key presses and a pointer click. They covered an empty history, replacement, multiple undos, reload, a losing placement, confirmed flush, retry, a reservoir board, a scoring placement and ranking rollback. Footer fit was checked at 320×568, 390×844, 667×375, 844×390, 768×1024, 1024×768 and 1366×768. A separate layout sweep checked 11 viewport sizes. These are geometry checks, not a readability assessment.

Outstanding acceptance work includes physical switches, one-switch and two-switch player testing, iOS Switch Control, Hub embedding, actual audio routing, Electron, Raspberry Pi performance and complete nonvisual play. Address the P0 controls before treating the game as ready for Benny.
