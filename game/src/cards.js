// Ember Arcana — the card pool. Fourteen original cards, each with one clear job.
// type: 'attack' | 'skill' | 'power'. target: 'enemy' | 'all' | 'self'.
// A power stays in play for the rest of the combat once played.
// Burn: a stack on an enemy; at the end of your turn it takes that much fire damage,
// then the stack falls by 1. Fan the Flames doubles Burn damage while it is in play.

export const CARD_DEFS = [
  {
    id: 'ember-strike', name: 'Ember Strike', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal 6 damage.', damage: 6,
  },
  {
    id: 'cinder-slash', name: 'Cinder Slash', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal 9 damage.', damage: 9,
  },
  {
    id: 'spark-flurry', name: 'Spark Flurry', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal 3 damage 3 times.', damage: 3, hits: 3,
  },
  {
    id: 'wildfire', name: 'Wildfire', cost: 2, type: 'attack', target: 'all',
    text: 'Deal 11 damage to ALL enemies.', damage: 11,
  },
  {
    id: 'searing-lance', name: 'Searing Lance', cost: 2, type: 'attack', target: 'enemy',
    text: 'Deal 13 damage. Apply 3 Burn.', damage: 13, burn: 3,
  },
  {
    id: 'ashen-guard', name: 'Ashen Guard', cost: 1, type: 'skill', target: 'self',
    text: 'Gain 8 Block.', block: 8,
  },
  {
    id: 'smoke-veil', name: 'Smoke Veil', cost: 1, type: 'skill', target: 'self',
    text: 'Gain 5 Block. Draw 1 card.', block: 5, draw: 1,
  },
  {
    id: 'stonewall-embers', name: 'Stonewall Embers', cost: 2, type: 'skill', target: 'self',
    text: 'Gain 15 Block.', block: 15,
  },
  {
    id: 'kindle', name: 'Kindle', cost: 1, type: 'skill', target: 'enemy',
    text: 'Apply 4 Burn.', burn: 4,
  },
  {
    id: 'ember-harvest', name: 'Ember Harvest', cost: 0, type: 'skill', target: 'self',
    text: 'Gain 1 Energy if any enemy is Burning. Draw 1 card.', energyIfBurning: 1, draw: 1,
  },
  {
    id: 'cauterize', name: 'Cauterize', cost: 1, type: 'skill', target: 'self',
    text: 'Heal 5 HP. Apply 2 Burn to ALL enemies.', heal: 5, burnAll: 2,
  },
  {
    id: 'fan-the-flames', name: 'Fan the Flames', cost: 1, type: 'power', target: 'self',
    text: 'Burn deals double damage while this is in play.', power: 'fan',
  },
  {
    id: 'inner-furnace', name: 'Inner Furnace', cost: 2, type: 'power', target: 'self',
    text: 'Gain 1 Energy every turn while this is in play.', power: 'furnace',
  },
  {
    id: 'phoenix-plunge', name: 'Phoenix Plunge', cost: 2, type: 'attack', target: 'enemy',
    text: 'Deal 10 damage. Heal 4 HP.', damage: 10, heal: 4,
  },
];

/** Look a card up by id; returns undefined for an unknown id. */
export function getCard(id) {
  return CARD_DEFS.find((card) => card.id === id);
}

/** The deck every run starts with: 10 cards, a mix of strikes, guards and one spark of Burn. */
export function startingDeck() {
  return [
    'ember-strike', 'ember-strike', 'ember-strike', 'ember-strike',
    'cinder-slash', 'cinder-slash',
    'ashen-guard', 'ashen-guard', 'ashen-guard',
    'kindle',
  ];
}

/** Three random reward cards, never the same card twice in one offer. */
export function rollRewardCards(random) {
  const pool = random.shuffle(CARD_DEFS);
  return pool.slice(0, 3).map((card) => card.id);
}

/** Short type label shown on the card face. */
export function typeLabel(type) {
  if (type === 'attack') return 'ATTACK';
  if (type === 'skill') return 'SKILL';
  return 'POWER';
}
