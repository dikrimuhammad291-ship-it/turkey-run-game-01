# Turkey Run — Escape Thanksgiving Dinner

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/dikrimuhammad291-ship-it/turkey-run-game-01/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/dikrimuhammad291-ship-it/turkey-run-game-01/reward.svg)](https://make.fun/c/turkey-run-game-01)

A canvas runner game — a make.fun bounty entry. You are Tom the turkey,
and Thanksgiving is coming.

**How to play:** press Space / ArrowUp, click, or tap to jump. Dodge the
ovens, the falling carving knives and the fences; grab corn for +10
points each; outrun the farmer with his pitchfork. Three hits and you
are dinner. Reach 1,500 m to escape to the woods.

**Features:** title screen, HUD (score, distance, hearts, progress bar
to freedom), caught and escaped end screens, restart with R or a click,
and synthesised WebAudio sounds (jump, corn, hit, win, caught).

Everything is original and drawn on canvas in `game/game.js` — no
images, no libraries, no network requests. `?shot=start|play|end&seed=1`
renders deterministic scenes (a seeded autopilot plays the real rules)
for the screenshots.

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library.
