// Ember Arcana — the screenshot scenes behind ?shot=map|play|boss|end.
// Each one plays the real rules forward from a fresh seeded run, steered by a
// simple autopilot (hit the weakest enemy, block the big incoming hit, Kindle
// early, spend energy every turn), so the frame is what a real game looks like
// and the same seed always gives the same frame.

import { createRun, enterNode, finishCombat, chooseReward, chooseRest, chooseTreasure } from './game.js';
import { playCard, endTurn, canPlay } from './combat.js';
import { getCard } from './cards.js';

/** Total damage the living enemies are about to deal this turn. */
function incomingDamage(combat) {
  let total = 0;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    const move = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
    if (move.kind === 'attack') total += (move.damage + enemy.strength) * (move.hits ?? 1);
  }
  return total;
}

/** The weakest living enemy's slot, for the autopilot to aim at. */
function weakestEnemy(combat) {
  let best = null;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    if (best === null || enemy.hp < best.hp) best = enemy;
  }
  return best ? best.slot : -1;
}

/** Should this card be played now, given the board? */
function wantsCard(combat, card) {
  if (card.type === 'power') return true;
  if (card.id === 'kindle') return combat.enemies.some((e) => e.alive && e.burn < 5);
  if (card.id === 'ember-harvest') return combat.enemies.some((e) => e.alive && e.burn > 0);
  if (card.id === 'cauterize') return combat.player.hp < combat.player.maxHp - 4 || combat.enemies.some((e) => e.alive);
  if (card.block) return incomingDamage(combat) > combat.player.block;
  return true; // attacks and the rest: play them
}

/** Play one full player turn with the autopilot, then end it. */
function autopilotTurn(combat) {
  let guard = 0;
  let played = true;
  while (played && combat.phase === 'player' && guard < 40) {
    played = false;
    guard += 1;
    for (let i = 0; i < combat.hand.length; i += 1) {
      const card = getCard(combat.hand[i]);
      if (!card || !canPlay(combat, i) || !wantsCard(combat, card)) continue;
      const target = card.target === 'enemy' ? weakestEnemy(combat) : -1;
      if (playCard(combat, i, target)) {
        played = true;
        break;
      }
    }
  }
  if (combat.phase === 'player') endTurn(combat);
}

/** Play a whole combat to its end. Returns 'won' or 'lost'. */
function autopilotCombat(combat) {
  for (let turn = 0; turn < 60 && combat.phase === 'player'; turn += 1) {
    autopilotTurn(combat);
  }
  return combat.phase;
}

/** Play turns until `turns` player turns have passed, then stop mid-turn. */
function autopilotTurns(combat, turns) {
  for (let t = 0; t < turns && combat.phase === 'player'; t += 1) autopilotTurn(combat);
}

/** The best reward card for the autopilot: most damage, then most block, then first. */
function bestRewardIndex(cards) {
  let best = 0;
  let bestScore = -1;
  cards.forEach((id, i) => {
    const card = getCard(id);
    const score = (card.damage ?? 0) * (card.hits ?? 1) + (card.block ?? 0) + (card.burn ?? 0) * 2 + (card.type === 'power' ? 6 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/**
 * Play the run forward until the boss room is entered (or the run ends).
 * Returns the run, standing at the boss combat / victory / defeat.
 */
function autopilotToBoss(run) {
  for (let step = 0; step < 40 && !run.won && !run.lost; step += 1) {
    const available = run.map.floors.flat().filter((n) => n.available);
    if (available.length === 0) break;
    // Prefer rest when hurt, treasure when offered, else the first room.
    let node = available[0];
    if (run.hp < run.maxHp * 0.55) {
      const rest = available.find((n) => n.type === 'rest');
      if (rest) node = rest;
    }
    const treasure = available.find((n) => n.type === 'treasure');
    if (treasure && run.hp > run.maxHp * 0.55) node = treasure;
    enterNode(run, node.id);
    // Standing at the boss: stop here, mid-fight, for the boss scene.
    if (node.type === 'boss') break;
    if (run.screen === 'combat') {
      autopilotCombat(run.combat);
      finishCombat(run);
      if (run.screen === 'reward') chooseReward(run, bestRewardIndex(run.reward.cards));
    } else if (run.screen === 'rest') {
      chooseRest(run, run.hp < run.maxHp * 0.7 ? 'heal' : 'vigor');
    } else if (run.screen === 'treasure') {
      chooseTreasure(run, 0);
    }
  }
  return run;
}

/**
 * Stage the named scene on a fresh run and return the run to draw.
 * map: after the first fight, back on the map with the road ahead visible.
 * play: mid-combat in the first fight, after a turn of real play.
 * boss: mid-fight against the Cinder King.
 * end: the run played to its end (victory if the autopilot wins).
 */
export function stageShot(name, seed) {
  const run = createRun(seed);
  if (name === 'map') {
    const available = run.map.floors.flat().filter((n) => n.available);
    enterNode(run, available[0].id);
    autopilotCombat(run.combat);
    finishCombat(run);
    if (run.screen === 'reward') chooseReward(run, bestRewardIndex(run.reward.cards));
    run.screen = 'map';
    return run;
  }
  if (name === 'play') {
    const available = run.map.floors.flat().filter((n) => n.available);
    enterNode(run, available[0].id);
    autopilotTurns(run.combat, 1);
    // Play two cards into the second turn so damage numbers and a thinner hand show.
    if (run.combat.phase === 'player') {
      for (let i = 0; i < run.combat.hand.length; i += 1) {
        const card = getCard(run.combat.hand[i]);
        if (card && card.type === 'attack' && canPlay(run.combat, i)) {
          playCard(run.combat, i, weakestEnemy(run.combat));
          break;
        }
      }
    }
    return run;
  }
  if (name === 'boss') {
    autopilotToBoss(run);
    if (run.screen === 'combat') {
      autopilotTurns(run.combat, 2);
    }
    return run;
  }
  // end: play the whole run.
  autopilotToBoss(run);
  if (run.screen === 'combat') {
    autopilotCombat(run.combat);
    finishCombat(run);
  }
  return run;
}
