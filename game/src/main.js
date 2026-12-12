// Inkbound Atlas — entry point: canvas setup, game loop, screen flow, and the
// wiring between input, world simulation, rendering and sound.
import { VIEW } from './config.js';
import { createWorld, startLevel, updateWorld, compassPulse, dropChalk, eraseChalk, say } from './world.js';
import { drawPlayfield, drawHud, drawOverlay } from './render.js';
import { drawPanel } from './minimap.js';
import { createInput, hitOverlayButton, hitPanelButton, playfieldToMaze } from './input.js';
import { unlockAudio, toggleMute, playCue } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');
const world = createWorld(seed);
if (shot) stageShot(world, shot);

function announce(text) { status.textContent = text; }

function advance() {
  playCue('click');
  if (world.screen === 'title') {
    world.screen = 'play';
    announce('Chart the maze: gather sun-shards, then reach the EXIT gate.');
  } else if (world.screen === 'paused' || world.screen === 'help') {
    world.screen = 'play';
  } else if (world.screen === 'levelDone') {
    startLevel(world, world.levelIndex + 1);
    world.screen = 'play';
    announce(`${world.spec.name}: find ${world.spec.shards} sun-shards.`);
  } else if (world.screen === 'victory') {
    world.totalScore = 0; world.totalTime = 0; world.totalSteps = 0;
    startLevel(world, 0);
    world.screen = 'play';
  }
}

function restartLevel() {
  if (world.screen === 'title') return;
  startLevel(world, world.levelIndex);
  world.screen = 'play';
  say(world, 'A fresh page in the atlas. The ink dries; you walk again.');
  playCue('click');
}

const input = createInput(canvas, {
  onKey(key) {
    unlockAudio();
    if (key === 'enter' || key === ' ') {
      if (world.screen !== 'play') { advance(); return; }
      if (key === ' ') { const ev = []; compassPulse(world, ev); ev.forEach(playCue); }
    } else if (key === 'e') {
      const ev = []; compassPulse(world, ev); ev.forEach(playCue);
    } else if (key === 'p' || key === 'escape') {
      if (world.screen === 'play') world.screen = 'paused';
      else if (world.screen === 'paused' || world.screen === 'help') world.screen = 'play';
    } else if (key === 'h') {
      world.screen = world.screen === 'help' ? 'play' : 'help';
    } else if (key === 'r') {
      restartLevel();
    } else if (key === 'm') {
      say(world, toggleMute() ? 'Sound off.' : 'Sound on.', 2);
    }
  },
  onClick(point, button) {
    unlockAudio();
    if (world.screen !== 'play') {
      if (hitOverlayButton(point)) advance();
      return;
    }
    const panelButton = hitPanelButton(point);
    if (panelButton === 'pulse') { const ev = []; compassPulse(world, ev); ev.forEach(playCue); return; }
    if (panelButton === 'pause') { world.screen = 'paused'; return; }
    if (panelButton === 'restart') { restartLevel(); return; }
    const mazePoint = playfieldToMaze(world, point);
    if (!mazePoint) return;
    if (button === 2) {
      if (eraseChalk(world, mazePoint.x, mazePoint.y)) playCue('chalk');
    } else if (dropChalk(world, mazePoint.x, mazePoint.y)) {
      playCue('chalk');
    }
  },
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function draw() {
  ctx.fillStyle = '#141d11';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawHud(ctx, world);
  drawPlayfield(ctx, world);
  drawPanel(ctx, world, input.mouse);
  drawOverlay(ctx, world);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    if (world.screen === 'play') {
      const events = updateWorld(world, dt, input.axis());
      events.forEach(playCue);
      if (world.screen !== 'play') announce('Garden charted. Press Enter for the next garden.');
    } else {
      world.clock += dt; // overlays still breathe: beacon, shards, sentinels bob
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce('Inkbound Atlas. Press Enter or click Begin charting.');
