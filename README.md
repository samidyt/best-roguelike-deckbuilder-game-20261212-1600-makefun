# Emberdeep Delve — a roguelike deckbuilder

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/samidyt/best-roguelike-deckbuilder-game-20261212-1600-makefun/rank.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/samidyt/best-roguelike-deckbuilder-game-20261212-1600-makefun/reward.svg)](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600)


An original roguelike deckbuilder that runs in a desktop browser from static
files, with no network requests. Built for the make.fun bounty
**"Make the best roguelike deckbuilder game"**
(`best-roguelike-deckbuilder-game-20261212-1600`).

## The game

You are the last Warden of the Emberdeep. Descend through ten floors of ember
and ash, build your deck one reward at a time, and end the run by unmaking
**the Hollow King**.

- **Deckbuilding** — start with 10 cards; after every fight choose 1 of 3 new
  cards (or skip). 24 unique cards: attacks, skills and powers, all upgradeable
  at campfires.
- **Combat** — 3 energy a turn, a 5-card hand, draw / discard / exhaust piles.
  Every enemy shows its **intent** (attack, block, buff, debuff) before it acts,
  so every turn is a readable puzzle.
- **Status effects** — Strength, Weak, Vulnerable and Burn on both sides.
- **The map** — a branching road of 10 rows: fights, elites, campfires,
  events and treasure, ending in the boss. Your path is your strategy.
- **Relics** — 8 lasting treasures (extra energy, healing, strength, gold…)
  from elites, treasure rooms and shrines.
- **Events** — a shrine, a wandering trader, old bones: small choices with
  real costs.
- **Run end** — beat the boss for victory, or fall and see your final stats.
  Every run is seeded; `?seed=N` replays one exactly.

## Controls

- **Mouse** — click a card, then click an enemy to target it. Click nodes on
  the map, buttons, and reward cards. Hover a card to lift it.
- **Keyboard** — `1–9` play cards, `E` / `Space` ends the turn, `D` views your
  deck, `M` peeks at the map during a fight, `Esc` cancels / closes.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no dependencies, no network: `game/index.html` and its ES
modules are all there is.

## Screenshots

`?shot=` stages a fixed scene for screenshots (with `&seed=1`):

| shot | scene |
| --- | --- |
| `1-combat.jpg` — `?shot=play` | mid-fight: hand, energy, intents, deck |
| `2-map.jpg` — `?shot=map` | the branching map, three floors in |
| `3-reward.jpg` — `?shot=reward` | choosing a card after a fight |
| `4-victory.jpg` — `?shot=end` | the run's end: the Hollow King falls |

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## License

MIT — see `LICENSE`.
