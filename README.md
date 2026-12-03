# Velocity GP — 6 Tracks, 12 Cars, 3-Lap Races

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Absaa00/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Absaa00/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game for [make.fun](https://make.fun) — built for the **best-racing-game-20261202-2000** competition ("Make the best racing game"). It runs offline in a desktop browser from static files: no network request, no server, no API key. Keyboard and mouse.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Drive with **Arrow keys or WASD** (Up = throttle, Down = brake / reverse), **P** to pause, **R** to restart, **M** to mute. Menus work with the mouse too.

## What is in the game

- **6 tracks** — hand-built Catmull-Rom circuits, 3.4–4.3 km each: Sunset Oval (3 corners), Desert Dunes Circuit (7), Rainforest Ring (11), Harbor Hairpins (10), Alpine Switchbacks (13), Neon City GP (15). 59 corners in all.
- **12 cars** — each with its own top speed (232–262 km/h), 0–100 km/h time (2.6–3.4 s) and grip (91–100%).
- **8-car grid, 3 laps a race** — you start last (P8) against 7 AI rivals with their own skill, racing line and mistakes.
- **8 checkpoint gates per lap** — a lap only counts when every gate is passed in order, so cutting the infield never pays.
- **Championship** — all 6 tracks, 18 laps, 25 points for a win down to 4 for P8.
- **Race HUD** — lap counter (LAP 2/3), live speed in km/h, position (P1/8), race time, best and last lap, a minimap with every car, off-track warning, countdown start and a FINAL LAP call.
- **Results table** — finishing order, times, best laps and points; best laps are saved between visits.
- **Sound, synthesised** — an engine hum that follows your speed, skid hiss, countdown beeps and a finish fanfare. WebAudio only, no audio files.

## Files

- `game/index.html` — the page; `game/src/main.js` boots it.
- `game/src/config.js` — every tuning number and colour.
- `game/src/tracks.js` — the 6 circuits (splines, lengths, corners).
- `game/src/cars.js` — the 12 cars and their stats.
- `game/src/physics.js` — arcade car physics (engine, brakes, drift, grass).
- `game/src/ai.js` — rival drivers and the screenshot autopilot.
- `game/src/race.js` — countdown, laps, gates, positions, timing, points.
- `game/src/render.js` — the track, the cars, the HUD and every menu.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — synthesised sound.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=`).
- `game/src/random.js` — the seeded RNG behind repeatable races.
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`).
- `screenshots/` — 4 real browser renders of the game's own code.

## License

MIT — see [LICENSE](LICENSE).
