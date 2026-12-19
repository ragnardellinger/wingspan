# WINGSPAN — roll sideways or clip the canyon

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ragnardellinger/wingspan/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ragnardellinger/wingspan/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Every gate in the canyon is a slot narrower than your 11 m wingspan, so the
only way through is to roll the wing to match the slot — knife-edge vertical,
banked 45°, or level and low — and thread it with metres to spare. Clearance
is measured at each wingtip and scored; clip the rock and the hull pays.
Crosswind gusts shove you sideways, boost trades fuel for speed and score,
and the run ends the way every flight should: lined up on runway 09 at dusk,
wing level, descending into the touchdown ring.

Entry for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
Static desktop browser game, keyboard + mouse, no network, no assets —
everything is drawn and synthesised in code.

## Controls

| Input | Action |
| --- | --- |
| A / D or ← / → | Roll the wing |
| Mouse | Steer the aircraft centre (↑ / ↓ nudge) |
| W / S | Throttle up / down |
| Shift | Boost (burns fuel) |
| P / H / M / R | Pause / help / mute / restart |
| Enter or click | Start, and fly again |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. To package the
entry dossier the way the grader does:

```sh
mkdir -p /tmp/flight-out
MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts
```

## Source map

- `game/src/main.js` — flight model, state machine, consequences
- `game/src/gates.js` — canyon slots, clearance maths, rock pillars
- `game/src/terrain.js` — sky, mesas, canyon, river, runway
- `game/src/plane.js` — the aeroplane
- `game/src/hud.js` — instruments, title, debrief screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — oscillator engine hum and effects
- `game/src/config.js` — tuning constants and palette
