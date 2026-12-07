# ZONEBREAK — 4 zones, 3 tactics, 2 halves, 7v7, 1 stamina bar

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/masoplek1011/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/masoplek1011/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**ZONEBREAK** — a 7-a-side soccer game on a pitch split into four marked zones: Build-Up, Progression, Creation, Finish. Saltmarsh Union (amber hoops, navy shorts) against Cobalt Athletic (white, teal). Pass forward through the zones to fill the Tempo meter — a full meter boosts your next shot. Every player carries a stamina ring, every presser shows a red cone, every pass is an arrow, every shot is an arc, and the crowd jumps when the ball crosses the line. Two halves, a match clock, a half-time card and a full-time card with a per-zone pass heatmap and man of the match.

## How to play

- **Move:** WASD or arrow keys. **Sprint:** Shift (drains stamina; below the red line you slow down).
- **Pass:** Space, or click toward a teammate. The thicker the arrow, the further forward the pass.
- **Shoot:** X (or K). A full Tempo meter makes the shot faster and higher.
- **Kick off:** Enter. **Second half:** Enter at half-time. **Rematch:** R at full-time. **Pause:** P.
- **Demo autopilot:** open `game/index.html?demo=1` and both teams play themselves — useful for watching a full match.

## What is in the game

- A complete match: kickoff, two 45-minute halves on a running clock, goals, half-time, full-time, rematch.
- Passing, pressing, shooting and stamina that reward shaping a move: build through the zones instead of chasing the ball.
- An AI that presses the carrier in pairs, holds its shape off the ball, tracks the ball with its keeper, and dives to save shots.
- Feel: passes that travel as visible arrows, shots that rise on a drawn arc, a crowd that erupts on a goal, synthesised kick/pass/whistle/cheer sounds (WebAudio, no files).
- Original everything: invented clubs, players, kits and sounds. No real-world names, art or music.

## Run it

No build step, no network. Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

## Files

- `game/index.html` — the page; `game/src/main.js` — boot, loop and phases.
- `game/src/config.js` — pitch, zones, speeds, stamina, Tempo numbers.
- `game/src/teams.js` — the two squads and their kickoff shapes.
- `game/src/match.js` — clock, halves, goals, Tempo, heatmap, man of the match.
- `game/src/physics.js` — the ball: passes, shot arcs, posts, keeper saves.
- `game/src/ai.js` — pressing, shape, keepers, tackles, the demo driver.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — pitch, zones, players, stamina rings, press cones, arrows, arcs, crowd.
- `game/src/hud.js` — scoreboard, clock, Tempo meter, banners, half/full-time cards.
- `game/src/audio.js` — synthesised sounds.
- `game/src/random.js` — the seeded RNG that keeps replays deterministic.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`.

Built for make.fun's **"Make the best soccer game"** bounty ($100 in USDC) by [@joedsor](https://make.fun/u/joedsor). Entry title: "ZONEBREAK — 4 zones, 3 tactics, 2 halves, 7v7, 1 stamina bar".
