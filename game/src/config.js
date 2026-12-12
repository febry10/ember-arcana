// Ember Arcana — every tuning number and colour in one place.
// The game draws on a fixed 1280x800 logical canvas; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

export const COLORS = {
  bgTop: '#1a0b16',
  bgMid: '#2b1220',
  bgBottom: '#160a12',
  panel: '#241019',
  panelEdge: '#5a2b3a',
  gold: '#f2c14e',
  ember: '#ff7a2f',
  emberBright: '#ffb347',
  flame: '#ff4d2e',
  ash: '#b8a6a0',
  bone: '#f5e9d3',
  ink: '#14090e',
  muted: '#c9a9b4',
  hp: '#e5484d',
  hpDark: '#7a1f24',
  block: '#5aa9e6',
  energy: '#3ec6e0',
  burn: '#ff6b35',
  poisonGreen: '#9acd32',
  cardAttack: '#7a2a1e',
  cardSkill: '#1e4d6b',
  cardPower: '#5b3a8c',
  cardEdge: '#e8c98a',
  enemyShadow: 'rgba(0,0,0,0.45)',
  mapLine: '#8a5a6b',
  mapLineDone: '#f2c14e',
  rest: '#7fd08a',
  treasure: '#f2c14e',
  elite: '#c94f6d',
  boss: '#e5484d',
  victory: '#ffd97a',
};

// ---- run ----
export const RUN = {
  startHp: 80,
  startGold: 40,
  baseEnergy: 3,
  handSize: 5,
  maxHand: 10,
  restHeal: 22,
  combatGoldMin: 14,
  combatGoldMax: 26,
  eliteGoldMin: 30,
  eliteGoldMax: 42,
};

// ---- map ----
export const MAP = {
  floors: 7, // floors 1..7, then the boss floor
  minNodes: 2,
  maxNodes: 3,
  topY: 230,
  bottomY: 660,
  leftX: 300,
  rightX: 980,
  nodeR: 24,
};

// ---- combat layout ----
export const COMBAT = {
  enemyAreaY: 120,
  enemyAreaH: 300,
  handY: 560,
  cardW: 148,
  cardH: 208,
  cardGap: 14,
  endTurnX: 1060,
  endTurnY: 690,
  endTurnW: 170,
  endTurnH: 52,
  deckPileX: 60,
  deckPileY: 690,
  discardPileX: 210,
  discardPileY: 690,
};

export const CARD = { w: 148, h: 208 };
