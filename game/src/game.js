// Ember Arcana — the run itself: one climb up the Spire.
// Holds the mage's HP, gold, deck and relics, the map, and whichever room the
// player is in. The main loop drives screens through these functions; the shot
// autopilot drives them too, so a screenshot stages a real run, not a mock-up.

import { RUN } from './config.js';
import { createRandom } from './random.js';
import { generateMap, markAvailable, travelTo } from './map.js';
import { startingDeck, rollRewardCards } from './cards.js';
import { combatForNode, RELICS } from './combat.js';

/** A brand-new run from a seed: fresh deck, fresh map, full HP. */
export function createRun(seed) {
  const random = createRandom(seed);
  const map = generateMap(random);
  markAvailable(map);
  return {
    seed,
    random,
    map,
    hp: RUN.startHp,
    maxHp: RUN.startHp,
    gold: RUN.startGold,
    deck: startingDeck(),
    relics: [],
    floor: 1,
    screen: 'title',
    combat: null,
    reward: null,
    treasure: null,
    node: null,
    restHeal: RUN.restHeal,
    stats: { damageDealt: 0, cardsPlayed: 0 },
    won: false,
    lost: false,
  };
}

/** Step onto a map node and open its room. Returns the node, or null if it is not available. */
export function enterNode(run, nodeId) {
  const node = travelTo(run.map, nodeId);
  if (!node) return null;
  run.node = node;
  run.floor = node.floor;
  if (node.type === 'boss' || node.type === 'combat' || node.type === 'elite') {
    run.combat = combatForNode(run.random, run, node);
    run.screen = 'combat';
  } else if (node.type === 'rest') {
    run.screen = 'rest';
  } else if (node.type === 'treasure') {
    run.treasure = run.random.shuffle(RELICS.slice()).slice(0, 2);
    run.screen = 'treasure';
  }
  return node;
}

/** A combat has ended (won or lost): settle its result and open the next screen. */
export function finishCombat(run) {
  const combat = run.combat;
  if (!combat || (combat.phase !== 'won' && combat.phase !== 'lost')) return;
  run.stats.damageDealt += combat.damageDealt;
  run.stats.cardsPlayed += combat.cardsPlayed;
  run.hp = combat.player.hp;
  if (combat.phase === 'lost') {
    run.screen = 'defeat';
    run.lost = true;
    return;
  }
  if (run.node.type === 'boss') {
    run.screen = 'victory';
    run.won = true;
    return;
  }
  run.reward = { gold: combat.goldWon ?? 0, cards: rollRewardCards(run.random) };
  run.screen = 'reward';
}

/** Take one of the three reward cards (index -1 skips), then back to the map. */
export function chooseReward(run, index) {
  if (index >= 0 && run.reward) run.deck.push(run.reward.cards[index]);
  run.reward = null;
  run.combat = null;
  run.screen = 'map';
}

/** Rest: heal, or bank the heat as +6 max HP. */
export function chooseRest(run, id) {
  if (id === 'heal') run.hp = Math.min(run.maxHp, run.hp + RUN.restHeal);
  else {
    run.maxHp += 6;
    run.hp = Math.min(run.maxHp, run.hp + 6);
  }
  run.screen = 'map';
}

/** Take one of the two relics on offer, then back to the map. */
export function chooseTreasure(run, index) {
  const relic = run.treasure[index];
  if (relic) {
    relic.apply(run);
    run.relics.push(relic);
  }
  run.treasure = null;
  run.screen = 'map';
}
