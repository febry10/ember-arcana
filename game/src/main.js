// Ember Arcana — boot and the one loop.
// Screens: title -> map -> combat / rest / treasure -> reward -> map ... -> victory / defeat.
// Cards are played by click (card, then enemy) or by number key (1-5, on the first
// living enemy); Space or E ends the turn; R starts a new run from an end screen.
//
// ?seed=N fixes the run. ?shot=map|play|boss|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.

import { VIEW, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRun, enterNode, finishCombat, chooseReward, chooseRest, chooseTreasure } from './game.js';
import { playCard, endTurn, canPlay, tickFloaters } from './combat.js';
import { getCard } from './cards.js';
import { ACTION_CONFIRM, ACTION_END_TURN, ACTION_CANCEL, ACTION_RESTART, createInput, hitAt } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_MAP, SCREEN_COMBAT, SCREEN_REWARD, SCREEN_REST, SCREEN_TREASURE, SCREEN_VICTORY, SCREEN_DEFEAT } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

/** The weakest living enemy's slot, for number-key plays. */
function weakestEnemy(combat) {
  let best = null;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    if (best === null || enemy.hp < best.hp) best = enemy;
  }
  return best ? best.slot : -1;
}

function runShot(name) {
  const run = stageShot(name, seed);
  // A staged frame keeps only the freshest floating numbers, so the shot reads
  // cleanly; live play shows them all.
  if (run.combat) {
    run.combat.floaters = run.combat.floaters.slice(-2);
    run.combat.shake = 0;
  }
  const view = {
    screen: run.screen, run, combat: run.combat, reward: run.reward,
    treasure: run.treasure, hover: { x: -1, y: -1 }, selectedCard: -1, hitAreas: [],
  };
  let painted = 0;
  function paint() {
    renderer.draw(view, 1.0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let run = createRun(seed);
  let selectedCard = -1;
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function beginRun() {
    run.screen = SCREEN_MAP;
    announce('The Cinder Spire. Choose your first room.');
  }

  function restart() {
    run = createRun(Math.floor(Math.random() * 4294967296));
    selectedCard = -1;
    run.screen = SCREEN_MAP;
    announce('A new climb begins.');
  }

  /** Play the selected hand card on an enemy slot (or on self / all). */
  function playSelected(handIndex, targetSlot) {
    const combat = run.combat;
    if (!combat || combat.phase !== 'player') return;
    const card = getCard(combat.hand[handIndex]);
    if (!card || !canPlay(combat, handIndex)) return;
    const target = card.target === 'enemy' ? targetSlot : -1;
    if (playCard(combat, handIndex, target)) {
      selectedCard = -1;
      settleCombat();
    }
  }

  /** End the turn, then settle a won or lost combat. */
  function endTurnFlow() {
    const combat = run.combat;
    if (!combat || combat.phase !== 'player') return;
    selectedCard = -1;
    endTurn(combat);
    settleCombat();
  }

  /** Move a finished combat on to its reward / victory / defeat screen. */
  function settleCombat() {
    const combat = run.combat;
    if (!combat) return;
    if (combat.phase === 'won' || combat.phase === 'lost') {
      finishCombat(run);
      if (run.screen === SCREEN_REWARD) announce(`Victory! +${run.reward.gold} gold. Choose a card.`);
      else if (run.screen === SCREEN_VICTORY) announce('Victory! The Spire is yours.');
      else if (run.screen === SCREEN_DEFEAT) announce('Defeat. The embers fade.');
    }
  }

  function handleClick(click) {
    if (!click) return;
    const view = currentView();
    const area = hitAt(view.hitAreas, click.x, click.y);
    if (!area) {
      selectedCard = -1;
      return;
    }
    if (area.id === 'begin') beginRun();
    else if (area.id === 'again') restart();
    else if (area.id === 'map-node') {
      enterNode(run, area.data.id);
      selectedCard = -1;
      if (run.screen === SCREEN_COMBAT) announce(`Floor ${run.floor}. Fight!`);
      else if (run.screen === SCREEN_REST) announce('The Ember Hearth. Rest a while.');
      else if (run.screen === SCREEN_TREASURE) announce('Treasure. Take one relic.');
    } else if (area.id === 'card') {
      if (run.screen === SCREEN_COMBAT) {
        selectedCard = selectedCard === area.data.index ? -1 : area.data.index;
      }
    } else if (area.id === 'enemy') {
      if (run.screen === SCREEN_COMBAT && selectedCard >= 0) playSelected(selectedCard, area.data.index);
    } else if (area.id === 'end-turn') {
      endTurnFlow();
    } else if (area.id === 'reward-card') {
      chooseReward(run, area.data.index);
      announce('Card added to your deck.');
    } else if (area.id === 'reward-skip') {
      chooseReward(run, -1);
    } else if (area.id === 'rest-option') {
      chooseRest(run, area.data.id);
      announce('Rested. Back to the map.');
    } else if (area.id === 'treasure-relic') {
      chooseTreasure(run, area.data.index);
      announce('Relic taken.');
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    const numCard = input.takeSelectedCard();
    if (numCard >= 0) {
      if (run.screen === SCREEN_COMBAT) {
        playSelected(numCard, weakestEnemy(run.combat));
        return;
      }
      if (run.screen === SCREEN_REST) {
        chooseRest(run, numCard === 0 ? 'heal' : 'vigor');
        return;
      }
      if (run.screen === SCREEN_REWARD && numCard < 3) {
        chooseReward(run, numCard);
        return;
      }
      if (run.screen === SCREEN_TREASURE && numCard < 2) {
        chooseTreasure(run, numCard);
        return;
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (run.screen === SCREEN_TITLE) beginRun();
      else if (run.screen === SCREEN_COMBAT && selectedCard >= 0) playSelected(selectedCard, weakestEnemy(run.combat));
      else if (run.screen === SCREEN_VICTORY || run.screen === SCREEN_DEFEAT) restart();
    }
    if (actions & ACTION_END_TURN) endTurnFlow();
    if (actions & ACTION_CANCEL) selectedCard = -1;
    if (actions & ACTION_RESTART) {
      if (run.screen === SCREEN_VICTORY || run.screen === SCREEN_DEFEAT) restart();
    }
  }

  function currentView() {
    return {
      screen: run.screen, run, combat: run.combat, reward: run.reward,
      treasure: run.treasure, hover: input.hover, selectedCard, hitAreas: viewAreas,
    };
  }
  const viewAreas = [];

  function frame(now) {
    requestAnimationFrame(frame);
    time += STEP;
    handleKeys();
    handleClick(input.takeClick());
    if (run.combat) tickFloaters(run.combat, STEP);
    settleCombat();
    const view = currentView();
    renderer.draw(view, time);
  }

  announce('Ember Arcana. Press Enter or click to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
