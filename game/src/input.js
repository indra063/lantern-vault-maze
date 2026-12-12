// Keyboard and mouse, both first-class: WASD/arrows steer, clicking a
// corridor pathfinds there, clicking a tool button uses it. Actions are
// queued as bits so the main loop decides what they mean per screen.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_FLARE = 16;
export const ACTION_CHALK = 32;
export const ACTION_BOMB = 64;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM, Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART, KeyM: ACTION_MUTE,
  Digit1: ACTION_FLARE, Digit2: ACTION_CHALK, Digit3: ACTION_BOMB,
};

export function createInput(canvas, onClick) {
  const held = new Set();
  let queued = 0;

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    held.add(event.code);
    if (!event.repeat && KEY_ACTIONS[event.code]) queued |= KEY_ACTIONS[event.code];
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    // The canvas is letterboxed by CSS object-fit; map through the same
    // scale so a click lands on the cell the player actually sees.
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const drawnW = 1280 * scale;
    const drawnH = 720 * scale;
    const x = (event.clientX - rect.left - (rect.width - drawnW) / 2) / scale;
    const y = (event.clientY - rect.top - (rect.height - drawnH) / 2) / scale;
    if (x >= 0 && x < 1280 && y >= 0 && y < 720) onClick(x, y);
  });

  return {
    direction() {
      let dx = 0; let dy = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) dx -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) dx += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) dy -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) dy += 1;
      return { dx, dy };
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
