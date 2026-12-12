// Ember Arcana — the creatures of the Cinder Spire. Six ordinary foes plus the boss,
// all original names, palettes and shapes (drawn in code by render.js).
// A move is one intent: attack (damage), block (gain Block), buff (gain Strength, which
// adds to every attack) or debuff (set the mage Burning). Each enemy cycles its moves
// in a fixed order, so its next intent is always readable.

export const ENEMY_DEFS = [
  {
    id: 'cinder-imp', name: 'Cinder Imp', hp: 24, shape: 'imp', palette: ['#ff8a3d', '#c33d1e', '#ffd27a'],
    moves: [
      { kind: 'attack', damage: 5 },
      { kind: 'attack', damage: 7 },
      { kind: 'buff', strength: 2 },
    ],
  },
  {
    id: 'ash-hound', name: 'Ash Hound', hp: 30, shape: 'hound', palette: ['#8a7f8d', '#4a3f4d', '#d8cdd2'],
    moves: [
      { kind: 'attack', damage: 6 },
      { kind: 'attack', damage: 8 },
      { kind: 'debuff', burn: 3 },
    ],
  },
  {
    id: 'smoke-wraith', name: 'Smoke Wraith', hp: 28, shape: 'wraith', palette: ['#b9c4d6', '#5d6b8c', '#e8eef7'],
    moves: [
      { kind: 'attack', damage: 7 },
      { kind: 'block', block: 9 },
      { kind: 'debuff', burn: 4 },
    ],
  },
  {
    id: 'soot-fiend', name: 'Soot Fiend', hp: 26, shape: 'fiend', palette: ['#7a5fd0', '#3d2a7a', '#c9b3ff'],
    moves: [
      { kind: 'attack', damage: 5 },
      { kind: 'debuff', burn: 3 },
      { kind: 'attack', damage: 10 },
    ],
  },
  {
    id: 'ember-serpent', name: 'Ember Serpent', hp: 34, shape: 'serpent', palette: ['#e84a5f', '#8c1f2f', '#ffb3a0'],
    moves: [
      { kind: 'attack', damage: 6, hits: 2 },
      { kind: 'block', block: 7 },
      { kind: 'attack', damage: 9 },
    ],
  },
  {
    id: 'golem-of-coals', name: 'Golem of Coals', hp: 44, shape: 'golem', palette: ['#6b6f75', '#33363b', '#ff9a3d'],
    moves: [
      { kind: 'attack', damage: 10 },
      { kind: 'block', block: 13 },
      { kind: 'buff', strength: 3 },
    ],
  },
];

export const BOSS_DEF = {
  id: 'cinder-king', name: 'The Cinder King', hp: 95, shape: 'king', palette: ['#ffb347', '#8c1f2f', '#ffd97a'],
  moves: [
    { kind: 'attack', damage: 12 },
    { kind: 'attack', damage: 8, hits: 2 },
    { kind: 'block', block: 16 },
    { kind: 'buff', strength: 3 },
    { kind: 'attack', damage: 14 },
  ],
};

/** Look an enemy up by id, including the boss. */
export function getEnemy(id) {
  if (id === BOSS_DEF.id) return BOSS_DEF;
  return ENEMY_DEFS.find((enemy) => enemy.id === id);
}

/** Which foes guard a normal combat on a given floor: one early, two later, sometimes three. */
export function rollEncounter(random, floor, elite) {
  const pool = ENEMY_DEFS.slice();
  if (elite) {
    const first = random.pick(pool.filter((e) => e.id === 'golem-of-coals' || e.id === 'ember-serpent'));
    const second = random.pick(pool.filter((e) => e.id !== first.id));
    return [first.id, second.id];
  }
  if (floor <= 2) return [random.pick(pool.slice(0, 3)).id];
  if (floor <= 4) {
    const first = random.pick(pool);
    const second = random.pick(pool.filter((e) => e.id !== first.id));
    return random.chance(0.5) ? [first.id] : [first.id, second.id];
  }
  const first = random.pick(pool);
  const second = random.pick(pool.filter((e) => e.id !== first.id));
  return random.chance(0.35) ? [first.id, second.id, random.pick(pool.filter((e) => e.id !== first.id && e.id !== second.id)).id] : [first.id, second.id];
}

/** Human-readable intent text for an enemy move, e.g. "Attack 12" or "Block 9". */
export function intentText(move) {
  if (move.kind === 'attack') return move.hits > 1 ? `Attack ${move.damage}x${move.hits}` : `Attack ${move.damage}`;
  if (move.kind === 'block') return `Block ${move.block}`;
  if (move.kind === 'buff') return `Buff +${move.strength}`;
  if (move.kind === 'debuff') return `Burn ${move.burn}`;
  return '';
}
