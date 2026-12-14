# best-fishing-game-20261213-1200
[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/lpy214/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/lpy214/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Last Light Lake

One lake, three spots, eight species — and the light is going.

A complete fishing game in the browser: a cutaway lake at the end of the day, where you can see the water, the line, the fish nosing at your bait, and exactly what the day has been worth. Cast from the dock, read the float, strike on the plunge, and fight the fish on line tension rather than button-mashing. Sell the creel at Marta's tackle shop, buy a better rod, line, bait and a lantern, and come back tomorrow for the species that only feed after dark.

## The game

- **Three spots that matter** — Reed Shallows (warm, weedy, quick bites), Old Pier Deep (the drop-off, bigger and warier fish), Mothlight Cove (still black water that wakes at dusk). Keys `1`–`3` move along the bank.
- **Times that matter** — a full day runs 06:30 to 22:00 with dawn, golden hour, dusk and night palettes. Moon Trout feed at dawn, Ember Koi at dusk, Stone Catfish and the legendary Old Mossback only after dark.
- **A cast you aim** — hold to charge power (further is deeper, warier water), `W`/`S` or the wheel sets how deep the bait sinks. Species cruise at their own depths, so depth is a choice, not a detail.
- **A bite you read** — the float dips for nibbles, and striking then spooks the fish. When it plunges with a **!**, strike at once; rarer fish give you less time. A shadow slides in before the bite if you're watching.
- **A fight you feel** — hold to reel, but the fish telegraphs its runs: release and lean `A`/`D` with it to unload the line. Tension in the red snaps the line; too much slack shakes the hook.
- **Eight original species** — Reed Minnow, Sunperch, Silver Dace, Ember Koi, Stone Catfish, Moon Trout, Lantern Pike and Old Mossback, each drawn procedurally with its own body, pattern and fight, weighed, measured and priced on the catch card.
- **A log and a shop** — the day log card stays in frame showing every catch and what the day is worth; the full log tracks all eight species and your best of each. The shop sells four rods, four lines, four baits and three lanterns that genuinely change the cast, the snap point, who comes looking, and whether the night bite exists.
- **Sound from nothing** — lapping water, plips, the bite chime, reel clicks, line strain and the catch jingle are all synthesised with WebAudio. No audio files, no images, no network requests: every pixel is drawn in code.

Progress (coins, gear, log, day) saves in `localStorage`. `?seed=` replays a deterministic lake; `?shot=cover|bite|catch|shop` stages the screenshot scenes; `?bot=1` lets the game play itself.

## Controls

| Input | Action |
|---|---|
| Hold `SPACE` / mouse, release | Charge and cast |
| `W` / `S` or mouse wheel | Bait depth |
| `SPACE` / click on the plunge | Strike |
| Hold `SPACE` / mouse | Reel in |
| `A` / `D` | Lean with the running fish |
| `1` `2` `3` | Change spot |
| `Q` | Cycle owned bait |
| `B` | Tackle shop (sell the creel, buy gear) |
| `L` | Catch log |
| `H` | How to fish |
| `M` | Mute |

## Run it

Static files, no build step:

```sh
node serve.ts        # serves game/ — open the printed localhost address
```

or serve `game/` with any static HTTP server and open `index.html`.

Hand in the entry (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
game/index.html        the page: one canvas, one module script
game/src/config.js     spots, species, gear, sky palettes — all balance data
game/src/random.js     seeded deterministic randomness
game/src/fishing.js    the rules: cast, bite, fight, creel, shop, day tally
game/src/fish-art.js   procedural portraits of the eight species
game/src/scene.js      sky by the hour, cutaway water, dock, angler, line, fx
game/src/hud.js        top bar, spot tabs, day log, meters, shop/log/catch panels
game/src/audio.js      WebAudio synthesis: lake bed, plips, chimes, clicks
game/src/main.js       boot, input, frame loop, screenshot staging, bot
main.ts                hands the game in (dossier via vendor/makefun-game.ts)
serve.ts               tiny static server for local play
screenshots/           1-cover (dusk fight) · 2-bite · 3-catch · 4-shop
shots.json             the ?shot= query behind each screenshot
```

<sub>Entered on [make.fun](https://make.fun/?ref=g0cnq9c3&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
