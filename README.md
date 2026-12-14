[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/haofanjiuju/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/haofanjiuju/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# Emberfall Banner

Lantern-knights against the ash wraiths, at dusk. A complete turn-based
tactics game that runs offline in a desktop browser from its own files — no
build step, no dependencies, no network requests, no image or audio assets.
Every unit, tile and sound is drawn and synthesized in code.

Lead five heroes — knight, archer, mage, cleric and lancer — across a
three-map campaign (The Ember Ford, The Ashen Chapel, Bannerfall) against
wraiths, brutes, hexers and the Ashen Herald. Terrain is a weapon: forest
cover breaks enemy aim, ruins shelter, hills stretch a bowshot, and the
river only yields at the stone bridge.

## How to play

- **Select** a hero to see blue move tiles and red attack tiles, with a
  dotted path preview. Click a blue tile to move (undo with `U`), or
  **Stay & Act** to fight from where you stand.
- **Attack**: hover an enemy for a combat forecast — damage, hit, crit,
  counterattack and cover — then click to strike. Enemies counter when you
  are in their reach.
- **Abilities** (`Q`): Shieldwall, Thorn Volley, Ember Nova, Dawn Mend and
  Piercing Dash, each on its own cooldown.
- **Enemy intent**: red `!` markers and dashed rings show who the wraiths
  mean to hit; `T` toggles the full threat zone.
- Heroes gain XP, level up, and carry their levels through the campaign.
  Three difficulties: Story, Banner, Ashen.
- Keys: arrows/WASD cursor · Enter confirm · Esc back · `E` end turn ·
  Tab next hero · `F` speed · `M` mute · `H` help · `R` restart.

## Run

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server -d game 8080
```

`main.ts` (Node 22) hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library. Logic tests: `node --test tests/`.
