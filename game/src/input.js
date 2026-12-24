// input.js — keyboard and mouse state. Movement keys are polled each frame
// for smooth weighted motion; one-shot actions (interact, map, pause) are
// queued as "pressed" events the game loop consumes exactly once.

export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false, wheel: 0 };

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);

export function installInput(canvas, toDesignCoords) {
  window.addEventListener('keydown', (e) => {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = toDesignCoords(e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toDesignCoords(e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y;
    mouse.down = true; mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', (e) => { mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Movement vector from WASD / arrows, normalised so diagonals are not faster.
export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export const sprintHeld = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
export const wasPressed = (code) => pressed.has(code);
export const interactPressed = () =>
  pressed.has('KeyE') || pressed.has('Space') || pressed.has('Enter') || mouse.clicked;
export const mapPressed = () => pressed.has('KeyM') || pressed.has('Tab');
export const pausePressed = () => pressed.has('Escape') || pressed.has('KeyP');
export const helpPressed = () => pressed.has('KeyH') || pressed.has('Slash');

// Called at the end of every frame so one-shot events fire exactly once.
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
  mouse.wheel = 0;
}
