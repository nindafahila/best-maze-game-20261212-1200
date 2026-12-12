# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/nindafahila/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/nindafahila/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Inkbound Atlas** — a maze game about a cartographer who charts the labyrinth
by walking it. Five hedgerow gardens, each larger and better guarded: gather
every sun-shard to unchain the EXIT gate, and watch your atlas map fill in as
you explore — blank ink is ground you have not walked. Ink sentinels patrol
the corridors (caught: back to your last shard, +10 seconds), thorn snares
slow you down, and every run is timed, step-counted and scored against par.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

The game is static files under `game/` and plays with no network request.
Screenshots in `screenshots/` are real renders of its own demo scenes
(`?shot=cover|gate|pulse|win&seed=7`).

## How to play

- **WASD / arrow keys** — walk · **Shift** — sprint (stamina bar)
- **Mouse click** — drop a chalk mark (shows on the atlas; right-click erases)
- **Space / E** — compass pulse: a golden route to the next shard, 3 seconds
- **P** pause · **R** restart garden · **H** help · **M** mute

Sun-shards restore a compass pulse and set your checkpoint. Score falls as
time and steps grow, so a wrong turn costs something — chart with intent.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
