// Mouse + keyboard input. The renderer registers every clickable rectangle in
// `state.hot`; this module turns pointer position and keys into actions the main
// loop consumes. Hover state lives on the shared state object so the renderer
// can lift the card under the cursor.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_END_TURN = 1 << 1;
export const ACTION_DECK = 1 << 2;
export const ACTION_MAP = 1 << 3;
export const ACTION_CANCEL = 1 << 4;

export function createInput(canvas, renderer, state) {
  let actions = 0;
  let click = null;       // { x, y } in logical coordinates, consumed once
  let keyCard = -1;       // number key 1-9 pressed, consumed once

  function updateHover(clientX, clientY) {
    const p = renderer.toLogical(clientX, clientY);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.hoverKind = null;
    state.hoverRef = null;
    const hot = state.hot ?? [];
    // Later rectangles are drawn on top, so search from the end.
    for (let i = hot.length - 1; i >= 0; i--) {
      const r = hot[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        state.hoverKind = r.kind;
        state.hoverRef = r.ref ?? null;
        break;
      }
    }
  }

  canvas.addEventListener('pointermove', (e) => updateHover(e.clientX, e.clientY));
  canvas.addEventListener('pointerdown', (e) => {
    updateHover(e.clientX, e.clientY);
    const p = renderer.toLogical(e.clientX, e.clientY);
    click = { x: p.x, y: p.y };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'enter' || k === ' ') actions |= ACTION_CONFIRM;
    else if (k === 'e') actions |= ACTION_END_TURN;
    else if (k === 'd') actions |= ACTION_DECK;
    else if (k === 'm') actions |= ACTION_MAP;
    else if (k === 'escape') actions |= ACTION_CANCEL;
    else if (k >= '1' && k <= '9') keyCard = Number(k) - 1;
    if ([' ', 'enter'].includes(k)) e.preventDefault();
  });

  return {
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    takeClick() {
      const out = click;
      click = null;
      return out;
    },
    takeKeyCard() {
      const out = keyCard;
      keyCard = -1;
      return out;
    },
    /** Whether a click is waiting to be handled. */
    hasClick() {
      return click !== null;
    },
    /** The hot rectangle under the last click, or null. */
    clickedHot() {
      if (!click) return null;
      const hot = state.hot ?? [];
      for (let i = hot.length - 1; i >= 0; i--) {
        const r = hot[i];
        if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) return r;
      }
      return null;
    },
  };
}
