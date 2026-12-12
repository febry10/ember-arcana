// Ember Arcana — keyboard and mouse input.
// The renderer registers clickable rectangles each frame (hit areas); a click is
// routed to the topmost area under the pointer. Keys are exposed as named actions
// the main loop consumes once per frame.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_END_TURN = 1 << 1;
export const ACTION_CANCEL = 1 << 2;
export const ACTION_RESTART = 1 << 3;

/** The clickable areas the renderer registered this frame, topmost last. */
export function createHitAreas() {
  return [];
}

/** Register a clickable rectangle: {x, y, w, h, id, data}. */
export function addHitArea(areas, x, y, w, h, id, data) {
  areas.push({ x, y, w, h, id, data });
}

/** The topmost hit area containing (x, y), or null. */
export function hitAt(areas, x, y) {
  for (let i = areas.length - 1; i >= 0; i -= 1) {
    const a = areas[i];
    if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return a;
  }
  return null;
}

/** Keyboard + mouse state for the canvas. */
export function createInput(canvas) {
  let actions = 0;
  let click = null; // {x, y} in logical canvas coordinates, consumed once
  let hover = { x: -1, y: -1 };
  let selectedCard = -1; // hand index of a selected card, -1 for none

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  canvas.addEventListener('mousemove', (event) => {
    hover = toLogical(event);
  });
  canvas.addEventListener('click', (event) => {
    click = toLogical(event);
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (key === 'e') {
      actions |= ACTION_END_TURN;
    } else if (key === 'escape') {
      actions |= ACTION_CANCEL;
    } else if (key === 'r') {
      actions |= ACTION_RESTART;
    } else if (key >= '1' && key <= '9') {
      // Number keys play the card in that hand slot (targeting the first living enemy).
      selectedCard = Number.parseInt(key, 10) - 1;
      actions |= ACTION_CONFIRM;
    }
  });

  return {
    get hover() { return hover; },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    get selectedCard() { return selectedCard; },
    set selectedCard(v) { selectedCard = v; },
    /** A number key chose this hand slot; consume it once. */
    takeSelectedCard() {
      const v = selectedCard;
      selectedCard = -1;
      return v;
    },
  };
}
