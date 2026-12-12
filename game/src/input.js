// Keyboard and mouse input: WASD/arrows to walk, Shift to sprint, click to
// drop chalk, right-click to erase it, buttons and overlays by mouse.
import { VIEW, PLAY, CELL } from './config.js';
import { cameraFor, OVERLAY_BUTTON } from './render.js';
import { PANEL_BUTTONS } from './minimap.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const mouse = { x: -99, y: -99, down: false };

  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW.w / rect.width),
      y: (event.clientY - rect.top) * (VIEW.h / rect.height),
    };
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    handlers.onKey(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => Object.assign(mouse, toGame(event)));
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    const point = toGame(event);
    Object.assign(mouse, point, { down: true });
    handlers.onClick(point, event.button);
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    axis() {
      return {
        dx: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
        dy: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
        sprint: keys.has('shift'),
      };
    },
  };
}

export const hitRect = (point, rect) =>
  point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;

export const hitOverlayButton = (point) => hitRect(point, OVERLAY_BUTTON);

export function hitPanelButton(point) {
  const button = PANEL_BUTTONS.find((b) => hitRect(point, b));
  return button ? button.id : null;
}

// A click inside the playfield, converted to maze coordinates (for chalk).
export function playfieldToMaze(world, point) {
  if (!hitRect(point, PLAY)) return null;
  const cam = cameraFor(world);
  return {
    x: cam.x + (point.x - PLAY.x) / CELL,
    y: cam.y + (point.y - PLAY.y) / CELL,
  };
}
