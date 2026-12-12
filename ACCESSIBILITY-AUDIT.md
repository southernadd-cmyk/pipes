# Tideworks accessibility audit

12 December 2026 · Standalone web game · **Not ready for Hub acceptance**

Reviewed against [Building for Benny’s Hub](https://github.com/NARBEHOUSE/Narbehouse.github.io/blob/main/bennyshub/ACCESSIBILITY.md), GitHub file blob `856908df5fba33827ce69028eec11fb72cb0a488`. The earlier Switch Edition and Switch Cab hardware results do not apply to Tideworks. This is an implementation review and automated browser test, without certification or endorsement.

## What a player can do today

Space cycles and Enter selects. There is no deadline while choosing. Undo placement appears in the scan after the available rows or columns, and on a result caused by a placement. The visible Undo button also works directly. Undo returns to the previous row and restores the pipe, queue, water, reservoir, crossed sections, penalties, total, best and local rankings. It does not consume the spare. It can be repeated within the round, including after reload. Existing saves cannot undo placements made before this update.

Confirming Run water commits the layout. Undo stops there, and also at a new round, retry or exit. Waiting while a selection is highlighted never advances the water. Auto Scan supports Enter-only play. The explicit one-switch link enables Auto Scan without navigating settings. The ordinary link follows the saved preference and defaults to two switches.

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
| P0 | §§2–4 Independent access | **Browser pass.** Enter-only play from the title through placement, Undo, confirmed flush and Next round. Options provides 1–5 second speed control. | Confirm all intervals and retry on the intended devices. |
| P0 | §§4, 10 Rest, brake and speech wait | **Browser pass for tested cases.** Shared controller includes the recurring silent blank. Tested chosen parking, 1–3 loops, Space brake, resume and simulated speech completion. | Validate hardware, native speech error/timeout behaviour and the visible badge in the Hub. |
| P0 | §§4, 11 Input ownership | **Browser pass for tested cases.** Shared guard, release handling, held reverse at 650 ms and cancellation on focus loss. Pump suppresses scan selection. | Exercise switch bounce, sensitivity settings, held transitions and device-specific release behaviour. |
| P0 | §§5, 7, 9 Speech and assistance | **Partial.** Shared voice choice and owned scan announcements are active. Inspect board includes the queue, flow, special tiles, one-way direction, links, per-cell status and an optional target reminder. No communication-speaker Help yet. | Test the spoken descriptions with the player and forced Help with narration off. |
| P1 | §4 Focus identity | **Browser pass for tested cases.** Settings retain their identity and Back from columns restores the selected row. New screens clear focus. | Verify every return path with live Hub settings updates. |
| P1 | §§5–7 Hub integration | **Partial.** Shared web modules provide same-origin settings and lifecycle support. GitHub Pages cannot inherit settings directly from a different Hub origin. No Hub exit yet. | Validate hosting, transport, launch and return in an actual Hub installation. |
| P1 | §§5, 11 Audio compatibility | **Fail for desktop readiness.** The game creates a Web Audio AudioContext. The guide identifies an Electron renderer risk. No SafeAudio or iOS audio integration. | Migrate sound to the supported audio path and exercise desktop and iOS playback. |
| P1 | §7 Menus, saves and confirmations | **Partial.** Instructions, options in play, local resume, score history, confirmed End game and Run water are present. No standard Pause, Restart, Help, Hub exit or confirmed reset. Auto-resume bypasses the title. A result can discard remaining Undo history on leaving. | Test all return routes, cancellation and save continuity. Add accessible pause and deliberate confirmation for irreversible changes. |
| P1 | §9 Visual access | **Partial.** Tablet footer buttons measured at least 64 px tall. Gold highlighting, labels and the choice pointer help. Dense 9 × 6 cells can be smaller than 64 px. Inspection identifies wrap positions by name and location. | Check contrast, target dimensions, scan emphasis and long labels on target hardware with the player. |
| P1 | Graphics quality appendix | **Fail.** WebGL, static fallback and reduced motion exist. No shared graphics resolver, device override or spoken resolved quality. | Implement the [graphics contract](https://github.com/NARBEHOUSE/Narbehouse.github.io/blob/main/docs/development/GRAPHICS-QUALITY.md) and test profiles without restarting play. |
| P2 | §§1, 8, 9 Choice design | **Pass for untimed two-key decisions.** No drag, chord, reflex or required sustained input. No Tideworks-specific exception in §8. | Preserve switch-only Undo and constant flow during scan changes. |
| Release | §§10–13 Acceptance and attribution | **Open.** Browser simulation only. Hub scan and voice modules and their licence are included under hub/. | Record device, browser, switch configuration, speech output and an intended player’s complete playthrough. |

## Reproducing the checks

Run `node test.cjs` for procedural deals and flow rules. With Python Playwright and Chromium installed, run `python test_access.py`. Set CHROME_BIN for a custom executable. Run python test_scan.py for shared-controller tests. It uses Chromium with a virtual clock and a simulated speech completion ticket. The Undo suite uses real-time simulated keyboard and pointer input. Passing it does not mean the Hub checklist passes.

Chromium tests used simulated key presses and a pointer click. They covered an empty history, replacement, multiple undos, reload, a losing placement, confirmed flush, retry, a reservoir board, a scoring placement and ranking rollback. Footer fit was checked at 320×568, 390×844, 667×375, 844×390, 768×1024, 1024×768 and 1366×768. A separate layout sweep checked 11 viewport sizes. These are geometry checks, not a readability assessment.

Outstanding acceptance work includes physical switches, one-switch and two-switch player testing, iOS Switch Control, Hub embedding, actual audio routing, Electron, Raspberry Pi performance and complete nonvisual play. Address remaining P0 speech and assistance gaps before treating the game as ready for Benny.

The tutorial browser suite uses an accelerated clock and captures requested speech text. It covers Enter-only guided practice and correction, the ten-page manual, one target announcement through three placements and Undo, and inspection with focus restoration and snapshot comparison. Audible output and player comprehension still need human verification.
