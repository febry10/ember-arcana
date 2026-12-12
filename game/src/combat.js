// Ember Arcana — turn-based card combat, the heart of the game.
// One combat: the mage's deck, hand and energy against one to three enemies.
// Each enemy shows its intent before it acts, so every turn is a small puzzle:
// block the big hit, Burn the tough one, spend energy where it matters most.
//
// Flow: startTurn (energy refills, Block fades, draw 5) -> player plays cards ->
// endTurn (Burn ticks, enemies act by their intents) -> next turn.
// Block absorbs damage and fades at the start of the owner's next turn. Strength
// adds to every attack. Burn ticks at the end of the mage's turn, then falls by 1.

import { RUN } from './config.js';
import { getCard } from './cards.js';
import { getEnemy, rollEncounter, BOSS_DEF } from './enemies.js';

export const RELICS = [
  {
    id: 'ember-heart', name: 'Ember Heart', text: '+8 max HP, heal 8 now.',
    apply(run) { run.maxHp += 8; run.hp = Math.min(run.maxHp, run.hp + 8); },
  },
  {
    id: 'coal-charm', name: 'Coal Charm', text: 'Start every combat with +1 Energy on turn 1.',
    apply() {},
  },
  {
    id: 'burning-lens', name: 'Burning Lens', text: 'Your Burn ticks deal +1 damage.',
    apply() {},
  },
];

/** Where an enemy stands on screen, by slot index and enemy count. */
export function enemySlot(index, count) {
  const cx = 640;
  const spacing = count === 1 ? 0 : 260;
  const startX = cx - ((count - 1) * spacing) / 2;
  return { x: startX + index * spacing, y: 300 };
}

export function hasRelic(run, id) {
  return run.relics.some((relic) => relic.id === id);
}

/** A fresh combat against the named enemies, using the run's deck and relics. */
export function createCombat(random, run, enemyIds) {
  const enemies = enemyIds.map((id, index) => {
    const def = getEnemy(id);
    return {
      def, hp: def.hp, maxHp: def.hp, block: 0, burn: 0, strength: 0,
      moveIndex: random.int(def.moves.length), alive: true, slot: index,
    };
  });
  const combat = {
    random, run,
    enemies,
    player: {
      hp: run.hp, maxHp: run.maxHp, block: 0, burn: 0, strength: 0,
      energy: RUN.baseEnergy, maxEnergy: RUN.baseEnergy, powers: new Set(),
    },
    drawPile: random.shuffle(run.deck.slice()),
    discardPile: [],
    hand: [],
    turn: 0,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    floaters: [], // {x, y, text, color, life, maxLife}
    log: [],
    shake: 0,
    cardsPlayed: 0,
    damageDealt: 0,
  };
  startTurn(combat);
  return combat;
}

/** Begin a player turn: energy refills, Block fades, Burn bites the mage, draw 5. */
export function startTurn(combat) {
  const { player } = combat;
  combat.turn += 1;
  player.block = 0;
  let energy = RUN.baseEnergy + (player.powers.has('furnace') ? 1 : 0);
  if (combat.turn === 1 && hasRelic(combat.run, 'coal-charm')) energy += 1;
  player.energy = energy;
  player.maxEnergy = energy;
  if (player.burn > 0) {
    const dmg = player.burn;
    player.hp -= dmg;
    addFloater(combat, 640, 470, `-${dmg}`, '#ff6b35');
    combat.log.push(`Burn sears you for ${dmg}.`);
    player.burn -= 1;
    if (player.hp <= 0) {
      player.hp = 0;
      combat.phase = 'lost';
      return;
    }
  }
  drawCards(combat, RUN.handSize - combat.hand.length);
  for (const enemy of combat.enemies) {
    if (enemy.alive) enemy.block = 0;
  }
  combat.phase = 'player';
}

/** Draw n cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(combat, n) {
  for (let i = 0; i < n; i += 1) {
    if (combat.hand.length >= RUN.maxHand) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = combat.random.shuffle(combat.discardPile);
      combat.discardPile = [];
      combat.log.push('The discard pile is shuffled back into the deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

/** Can the card in this hand slot be played right now? */
export function canPlay(combat, handIndex) {
  if (combat.phase !== 'player') return false;
  const id = combat.hand[handIndex];
  if (!id) return false;
  return getCard(id).cost <= combat.player.energy;
}

/** Play the card in a hand slot, at an enemy (or -1 for self / all). */
export function playCard(combat, handIndex, targetIndex) {
  const id = combat.hand[handIndex];
  if (!id || !canPlay(combat, handIndex)) return false;
  const card = getCard(id);
  const { player } = combat;
  let target = null;
  if (card.target === 'enemy') {
    target = combat.enemies[targetIndex];
    if (!target || !target.alive) target = combat.enemies.find((e) => e.alive) ?? null;
    if (!target) return false;
  }
  player.energy -= card.cost;
  combat.hand.splice(handIndex, 1);
  combat.discardPile.push(id);
  combat.cardsPlayed += 1;
  const px = 640;
  const py = 520;

  if (card.power) {
    player.powers.add(card.power);
    addFloater(combat, px, py - 60, card.name, '#c9b3ff');
    combat.log.push(`${card.name}: a lasting power kindles.`);
    return true;
  }
  if (card.block) {
    player.block += card.block;
    addFloater(combat, px, py - 40, `+${card.block} Block`, '#5aa9e6');
  }
  if (card.draw) drawCards(combat, card.draw);
  if (card.energyIfBurning && combat.enemies.some((e) => e.alive && e.burn > 0)) {
    player.energy += card.energyIfBurning;
    addFloater(combat, px, py - 60, `+${card.energyIfBurning} Energy`, '#3ec6e0');
  }
  if (card.heal) {
    player.hp = Math.min(player.maxHp, player.hp + card.heal);
    addFloater(combat, px, py - 80, `+${card.heal} HP`, '#7fd08a');
  }
  if (card.burnAll) {
    for (const enemy of combat.enemies) {
      if (enemy.alive) applyBurn(combat, enemy, card.burnAll);
    }
  }
  if (card.burn && target) applyBurn(combat, target, card.burn);
  if (card.damage) {
    const hits = card.hits ?? 1;
    const targets = card.target === 'all' ? combat.enemies.filter((e) => e.alive) : [target];
    for (const enemy of targets) {
      for (let h = 0; h < hits; h += 1) {
        dealDamage(combat, enemy, card.damage + player.strength);
      }
    }
  }
  combat.run.hp = player.hp;
  if (combat.enemies.every((e) => !e.alive)) finishCombat(combat);
  return true;
}

/** Add Burn stacks to an enemy. */
function applyBurn(combat, enemy, amount) {
  enemy.burn += amount;
  const slot = enemySlot(enemy.slot, combat.enemies.length);
  addFloater(combat, slot.x, slot.y - 110, `Burn ${enemy.burn}`, '#ff6b35');
}

/** Damage one enemy, through its Block; returns the HP damage dealt. */
function dealDamage(combat, enemy, amount) {
  if (!enemy.alive || amount <= 0) return 0;
  let rest = amount;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, rest);
    enemy.block -= absorbed;
    rest -= absorbed;
  }
  if (rest > 0) {
    enemy.hp -= rest;
    combat.damageDealt += rest;
    const slot = enemySlot(enemy.slot, combat.enemies.length);
    addFloater(combat, slot.x + (combat.random.next() * 60 - 30), slot.y - 60, `-${rest}`, '#ffd97a');
    if (rest >= 12) combat.shake = Math.max(combat.shake, 9);
    else if (rest >= 8) combat.shake = Math.max(combat.shake, 5);
  }
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    combat.log.push(`${enemy.def.name} crumbles to ash.`);
  }
  return rest;
}

/** End the player's turn: Burn ticks, then every living enemy acts on its intent. */
export function endTurn(combat) {
  if (combat.phase !== 'player') return;
  combat.phase = 'enemy';
  // Burn ticks at the end of the mage's turn.
  const lens = hasRelic(combat.run, 'burning-lens') ? 1 : 0;
  const fan = combat.player.powers.has('fan') ? 2 : 1;
  for (const enemy of combat.enemies) {
    if (!enemy.alive || enemy.burn <= 0) continue;
    const dmg = enemy.burn * fan + lens;
    enemy.hp -= dmg;
    combat.damageDealt += dmg;
    const slot = enemySlot(enemy.slot, combat.enemies.length);
    addFloater(combat, slot.x, slot.y - 80, `Burn -${dmg}`, '#ff6b35');
    enemy.burn -= 1;
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      combat.log.push(`${enemy.def.name} burns out.`);
    }
  }
  if (combat.enemies.every((e) => !e.alive)) {
    finishCombat(combat);
    return;
  }
  // Enemies act in slot order.
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    const move = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
    enemyAct(combat, enemy, move);
    enemy.moveIndex += 1;
    if (combat.player.hp <= 0) {
      combat.player.hp = 0;
      combat.phase = 'lost';
      combat.run.hp = 0;
      return;
    }
  }
  // Discard the hand, then the next turn begins.
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  startTurn(combat);
}

/** One enemy acts on its intent against the mage. */
function enemyAct(combat, enemy, move) {
  const { player } = combat;
  const slot = enemySlot(enemy.slot, combat.enemies.length);
  if (move.kind === 'attack') {
    const hits = move.hits ?? 1;
    const dmg = move.damage + enemy.strength;
    for (let h = 0; h < hits; h += 1) {
      let rest = dmg;
      if (player.block > 0) {
        const absorbed = Math.min(player.block, rest);
        player.block -= absorbed;
        rest -= absorbed;
      }
      if (rest > 0) {
        player.hp -= rest;
        addFloater(combat, 640, 470, `-${rest}`, '#e5484d');
        combat.shake = Math.max(combat.shake, 7);
      }
    }
    combat.log.push(`${enemy.def.name} strikes for ${dmg}${hits > 1 ? ` x${hits}` : ''}.`);
  } else if (move.kind === 'block') {
    enemy.block += move.block;
    addFloater(combat, slot.x, slot.y - 60, `+${move.block} Block`, '#5aa9e6');
  } else if (move.kind === 'buff') {
    enemy.strength += move.strength;
    addFloater(combat, slot.x, slot.y - 60, `+${move.strength} Strength`, '#c9b3ff');
    combat.log.push(`${enemy.def.name} grows stronger.`);
  } else if (move.kind === 'debuff') {
    player.burn += move.burn;
    addFloater(combat, 640, 470, `Burn ${move.burn}`, '#ff6b35');
    combat.log.push(`${enemy.def.name} sets you Burning (${move.burn}).`);
  }
  combat.run.hp = player.hp;
}

/** The fight is over and the mage stands: gold and a card reward are rolled. */
function finishCombat(combat) {
  combat.phase = 'won';
  const elite = combat.enemies.length >= 2 && combat.enemies.some((e) => e.def.hp >= 40);
  const gold = combat.random.range(14, 26) + (elite ? 16 : 0);
  combat.run.gold += gold;
  combat.goldWon = gold;
  combat.log.push(`Victory! +${gold} gold.`);
}

/** A floating damage number / label, animated by render.js. Spread out when
 *  several land at once so they never print on top of each other; the spread is
 *  bounded so late floaters never drift onto the intent bubble or the HP bar. */
export function addFloater(combat, x, y, text, color) {
  const n = combat.floaters.length;
  combat.floaters.push({
    x: x + ((n % 3) - 1) * 46,
    y: y - (Math.floor(n / 3) % 2) * 24,
    text, color, life: 1, maxLife: 1,
  });
}

/** Age the floating numbers; called once a frame. */
export function tickFloaters(combat, dt) {
  for (const floater of combat.floaters) floater.life -= dt / 1.1;
  combat.floaters = combat.floaters.filter((f) => f.life > 0);
  if (combat.shake > 0) combat.shake = Math.max(0, combat.shake - dt * 22);
}

/** Build a combat for a map node: boss, elite or a normal encounter by floor. */
export function combatForNode(random, run, node) {
  if (node.type === 'boss') return createCombat(random, run, [BOSS_DEF.id]);
  if (node.type === 'elite') return createCombat(random, run, rollEncounter(random, node.floor, true));
  return createCombat(random, run, rollEncounter(random, node.floor, false));
}
