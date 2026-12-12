# Ember Arcana

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/febry10/ember-arcana/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/febry10/ember-arcana/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder: a lone ember-mage climbs the Cinder Spire, fighting
through a branching map of rooms with a deck of fire cards, and burns the
Cinder King at the top.

- **Map:** branching rooms — fights, elites, rest sites, treasure, and the boss.
- **Combat:** turn-based card battles. 3 energy a turn, a hand of 5, a deck and
  a discard pile. Enemies show their next intent before they act.
- **Cards:** 14 original cards — attacks, blocks, and powers built around
  **Burn**: stacks of fire that tick at the end of your turn. Kindle it, fan it,
  harvest it.
- **Enemies:** six original foes plus the boss, the Cinder King, each drawn in
  code with its own palette and shape.
- **Runs:** seeded RNG (`?seed=N` reproduces a run). Win a fight, pick 1 of 3
  cards; rest to heal; take relics. Beat the boss to win the run.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network
requests — plain static files under `game/`.

Play with mouse and keyboard: click a card, then click an enemy; press 1–5 to
play a card; Space or E ends your turn; R starts a new run from an end screen.

## Screenshots

`?shot=map`, `?shot=play`, `?shot=boss`, `?shot=end` (with `&seed=N`) stage
real game states played forward by an autopilot, for screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xttqesbf&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
