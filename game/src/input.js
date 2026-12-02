// Keyboard and mouse input. Arrows/WASD drive, Space drifts, P pauses,
// Enter confirms, Esc goes back. Clicks are reported as {x, y} in canvas
// pixels for the menu buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BACK = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key === 'Enter' || e.key === ' ') actions |= ACTION_CONFIRM;
    if (e.key === 'p' || e.key === 'P') actions |= ACTION_PAUSE;
    if (e.key === 'Escape') actions |= ACTION_BACK;
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  return {
    /** Driving input for this frame: throttle, brake, steer, drift. */
    drive() {
      const throttle = keys.has('arrowup') || keys.has('w') ? 1 : 0;
      const brake = keys.has('arrowdown') || keys.has('s') ? 1 : 0;
      const steer = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
      return { throttle, brake, steer, drift: keys.has(' ') };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
