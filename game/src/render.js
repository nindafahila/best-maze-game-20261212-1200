// Rendering the main view: hedgerow maze with raised walls, lantern light,
// the cartographer, ink sentinels, sun-shards, the EXIT gate, HUD and overlays.
import { VIEW, PLAY, CELL } from './config.js';
import { clamp, hash2, formatTime } from './random.js';
import { exploredPercent } from './world.js';

export const OVERLAY_BUTTON = { x: 300, y: 520, w: 280, h: 58 };

export function cameraFor(world) {
  const viewW = PLAY.w / CELL, viewH = PLAY.h / CELL;
  const shakeX = world.shake ? Math.sin(world.clock * 61) * world.shake * 0.12 : 0;
  const shakeY = world.shake ? Math.cos(world.clock * 53) * world.shake * 0.12 : 0;
  return {
    x: clamp(world.player.x - viewW / 2, -0.6, Math.max(-0.6, world.maze.cols - viewW + 0.6)) + shakeX,
    y: clamp(world.player.y - viewH / 2, -0.6, Math.max(-0.6, world.maze.rows - viewH + 0.6)) + shakeY,
    viewW, viewH,
  };
}

export const toScreen = (cam, x, y) => ({
  x: PLAY.x + (x - cam.x) * CELL,
  y: PLAY.y + (y - cam.y) * CELL,
});

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

function drawFloor(ctx, world, cam) {
  const t = world.theme;
  const x0 = Math.max(0, Math.floor(cam.x)), x1 = Math.min(world.maze.cols - 1, Math.ceil(cam.x + cam.viewW));
  const y0 = Math.max(0, Math.floor(cam.y)), y1 = Math.min(world.maze.rows - 1, Math.ceil(cam.y + cam.viewH));
  ctx.fillStyle = t.sky;
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const s = toScreen(cam, x, y);
      ctx.fillStyle = (x + y) % 2 ? t.floorA : t.floorB;
      ctx.fillRect(s.x, s.y, CELL + 1, CELL + 1);
      // Deterministic ground detail: grass tufts, pebbles, tiny flowers.
      const h = hash2(x, y, world.levelIndex * 13 + 7);
      ctx.strokeStyle = t.decor;
      ctx.lineWidth = 2;
      if (h < 0.42) {
        const gx = s.x + 10 + h * 60, gy = s.y + CELL - 9;
        ctx.beginPath();
        for (let i = -1; i <= 1; i++) { ctx.moveTo(gx + i * 4, gy); ctx.lineTo(gx + i * 6, gy - 9 - Math.abs(i) * -2); }
        ctx.stroke();
      } else if (h < 0.58) {
        ctx.fillStyle = 'rgba(90,80,60,0.35)';
        ctx.beginPath(); ctx.ellipse(s.x + 14 + h * 40, s.y + 36, 6, 3.5, 0, 0, 6.29); ctx.fill();
      } else if (h < 0.68) {
        ctx.fillStyle = '#e77a9b';
        const fx = s.x + 16 + h * 30, fy = s.y + 16;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(fx + Math.cos(i * 1.257) * 4, fy + Math.sin(i * 1.257) * 4, 3, 0, 6.29);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 6.29); ctx.fill();
      }
    }
  }
}

function wallSegment(ctx, world, cam, ax, ay, bx, by) {
  const t = world.theme;
  const a = toScreen(cam, ax, ay), b = toScreen(cam, bx, by);
  ctx.lineCap = 'round';
  // Drop shadow, dark body, lit top: the hedge reads as raised, not painted.
  ctx.strokeStyle = 'rgba(20,28,18,0.35)';
  ctx.lineWidth = CELL * 0.40;
  ctx.beginPath(); ctx.moveTo(a.x + 4, a.y + 7); ctx.lineTo(b.x + 4, b.y + 7); ctx.stroke();
  ctx.strokeStyle = t.wallEdge;
  ctx.lineWidth = CELL * 0.40;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = t.wall;
  ctx.lineWidth = CELL * 0.33;
  ctx.beginPath(); ctx.moveTo(a.x, a.y - 3); ctx.lineTo(b.x, b.y - 3); ctx.stroke();
  ctx.strokeStyle = t.wallTop;
  ctx.lineWidth = CELL * 0.20;
  ctx.beginPath(); ctx.moveTo(a.x, a.y - 6); ctx.lineTo(b.x, b.y - 6); ctx.stroke();
  // Leaf speckle along the crest, stable per segment.
  ctx.fillStyle = t.decor;
  for (let i = 0; i < 4; i++) {
    const f = 0.14 + i * 0.24;
    const h = hash2(Math.round(ax * 3 + bx), Math.round(ay * 3 + by) + i * 17, world.levelIndex);
    ctx.beginPath();
    ctx.arc(a.x + (b.x - a.x) * f + (h - 0.5) * 8, a.y + (b.y - a.y) * f - 8 + h * 5, 2.6 + h * 2.2, 0, 6.29);
    ctx.fill();
  }
}

function drawWalls(ctx, world, cam) {
  const x0 = Math.max(0, Math.floor(cam.x) - 1), x1 = Math.min(world.maze.cols - 1, Math.ceil(cam.x + cam.viewW));
  const y0 = Math.max(0, Math.floor(cam.y) - 1), y1 = Math.min(world.maze.rows - 1, Math.ceil(cam.y + cam.viewH));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const cell = world.maze.at(x, y);
      if (cell.walls[0]) wallSegment(ctx, world, cam, x, y, x + 1, y);
      if (cell.walls[3]) wallSegment(ctx, world, cam, x, y, x, y + 1);
      if (x === world.maze.cols - 1 && cell.walls[1]) wallSegment(ctx, world, cam, x + 1, y, x + 1, y + 1);
      if (y === world.maze.rows - 1 && cell.walls[2]) wallSegment(ctx, world, cam, x, y + 1, x + 1, y + 1);
    }
  }
}

function drawShard(ctx, world, cam, shard) {
  if (shard.taken) return;
  const s = toScreen(cam, shard.x, shard.y);
  const bob = Math.sin(world.clock * 2.6 + shard.phase) * 5;
  const glow = ctx.createRadialGradient(s.x, s.y + bob, 2, s.x, s.y + bob, 42);
  glow.addColorStop(0, 'rgba(255,217,122,0.75)');
  glow.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(s.x, s.y + bob, 42, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(Math.sin(world.clock * 1.8 + shard.phase) * 0.25);
  ctx.fillStyle = '#ffcf4d';
  ctx.strokeStyle = '#9a6a14';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -19); ctx.lineTo(12, 0); ctx.lineTo(0, 19); ctx.lineTo(-12, 0); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(0, -19); ctx.lineTo(12, 0); ctx.lineTo(0, 0); ctx.lineTo(-12, 0); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, world, cam) {
  const open = world.shardsGot >= world.spec.shards;
  const s = toScreen(cam, world.exit.x + 0.5, world.exit.y + 0.5);
  const pulse = 0.5 + 0.5 * Math.sin(world.clock * 3);
  // Beacon of light so the way out is findable across the garden.
  const beam = ctx.createLinearGradient(s.x, s.y - 190, s.x, s.y);
  beam.addColorStop(0, 'rgba(255,217,122,0)');
  beam.addColorStop(1, open ? `rgba(255,217,122,${0.42 + pulse * 0.2})` : 'rgba(255,217,122,0.16)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(s.x - 9, s.y); ctx.lineTo(s.x - 30, s.y - 190); ctx.lineTo(s.x + 30, s.y - 190); ctx.lineTo(s.x + 9, s.y);
  ctx.closePath(); ctx.fill();
  // Stone arch with two pillars and a golden door.
  ctx.fillStyle = 'rgba(20,28,18,0.35)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 22, 30, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = open ? '#ffdf8a' : '#c9b083';
  roundRect(ctx, s.x - 17, s.y - 26, 34, 48, 15); ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#6e5a3a';
  roundRect(ctx, s.x - 27, s.y - 30, 11, 54, 4); ctx.fill();
  roundRect(ctx, s.x + 16, s.y - 30, 11, 54, 4); ctx.fill();
  ctx.fillStyle = '#8a744a';
  roundRect(ctx, s.x - 29, s.y - 40, 58, 13, 6); ctx.fill();
  ctx.strokeStyle = '#5c4a26'; ctx.lineWidth = 2; ctx.stroke();
  if (!open) { // chains across the locked door
    ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s.x - 18, s.y - 14); ctx.lineTo(s.x + 18, s.y + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 18, s.y - 14); ctx.lineTo(s.x - 18, s.y + 12); ctx.stroke();
    ctx.fillStyle = '#4a4038';
    ctx.beginPath(); ctx.arc(s.x, s.y - 1, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(s.x, s.y - 3, 2.6, 0, 6.29); ctx.fill();
  } else {
    ctx.strokeStyle = `rgba(255,240,180,${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y + 4, 30 + pulse * 8, 0, 6.29); ctx.stroke();
  }
  // EXIT sign, readable at a glance.
  ctx.fillStyle = open ? '#b8860b' : '#5c5344';
  roundRect(ctx, s.x - 34, s.y - 72, 68, 26, 7); ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', s.x, s.y - 58);
}

function drawSentinel(ctx, world, cam, sentry) {
  const s = toScreen(cam, sentry.x, sentry.y);
  const bob = Math.sin(world.clock * 3.2 + sentry.phase) * 4;
  const aura = ctx.createRadialGradient(s.x, s.y + bob, 4, s.x, s.y + bob, 46);
  aura.addColorStop(0, 'rgba(84,60,140,0.55)');
  aura.addColorStop(1, 'rgba(84,60,140,0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(s.x, s.y + bob, 46, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(20,16,40,0.4)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 20, 17, 5.5, 0, 0, 6.29); ctx.fill();
  // Ink teardrop body with a wavy hem.
  ctx.fillStyle = '#2c2145';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 30 + bob);
  ctx.bezierCurveTo(s.x + 20, s.y - 12 + bob, s.x + 19, s.y + 8 + bob, s.x + 15, s.y + 17 + bob);
  for (let i = 0; i < 4; i++) {
    const hx = s.x + 15 - i * 10;
    ctx.quadraticCurveTo(hx - 5, s.y + 9 + bob + Math.sin(world.clock * 6 + i) * 3, hx - 10, s.y + 17 + bob);
  }
  ctx.bezierCurveTo(s.x - 19, s.y + 8 + bob, s.x - 20, s.y - 12 + bob, s.x, s.y - 30 + bob);
  ctx.fill();
  ctx.strokeStyle = '#6d559a'; ctx.lineWidth = 2; ctx.stroke();
  // Eyes that track the cartographer.
  const look = clamp((world.player.x - sentry.x) * 2, -3.5, 3.5);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#f4efff';
    ctx.beginPath(); ctx.ellipse(s.x + side * 7.5, s.y - 8 + bob, 4.6, 6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1a1229';
    ctx.beginPath(); ctx.arc(s.x + side * 7.5 + look, s.y - 7 + bob, 2.3, 0, 6.29); ctx.fill();
  }
}

function drawPlayer(ctx, world, cam) {
  const p = world.player;
  const s = toScreen(cam, p.x, p.y);
  const bob = Math.abs(Math.sin(world.clock * 10)) * 3.2 * p.moving;
  const face = p.face;
  ctx.fillStyle = 'rgba(20,28,18,0.4)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 20, 16, 5.5, 0, 0, 6.29); ctx.fill();
  // Scarf streaming behind.
  ctx.strokeStyle = '#d95f4b';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - face * 4, s.y - 12 - bob);
  ctx.quadraticCurveTo(s.x - face * 20, s.y - 16 - bob + Math.sin(world.clock * 7) * 3,
    s.x - face * 30, s.y - 6 - bob + Math.sin(world.clock * 7 + 1) * 4);
  ctx.stroke();
  // Cloak.
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 16 - bob);
  ctx.quadraticCurveTo(s.x + 15, s.y - 6 - bob, s.x + 13, s.y + 18 - bob);
  ctx.quadraticCurveTo(s.x, s.y + 23 - bob, s.x - 13, s.y + 18 - bob);
  ctx.quadraticCurveTo(s.x - 15, s.y - 6 - bob, s.x, s.y - 16 - bob);
  ctx.fill();
  ctx.strokeStyle = '#144a47'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#2a8a84';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 16 - bob);
  ctx.quadraticCurveTo(s.x + face * 12, s.y - 4 - bob, s.x + face * 10, s.y + 16 - bob);
  ctx.quadraticCurveTo(s.x + face * 2, s.y + 18 - bob, s.x, s.y - 16 - bob);
  ctx.fill();
  // Boots stepping.
  ctx.fillStyle = '#4a3421';
  const step = Math.sin(world.clock * 10) * 6 * p.moving;
  roundRect(ctx, s.x - 11 + step * 0.6, s.y + 16 - bob, 9, 6, 3); ctx.fill();
  roundRect(ctx, s.x + 2 - step * 0.6, s.y + 16 - bob, 9, 6, 3); ctx.fill();
  // Head and wide cartographer's hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(s.x, s.y - 21 - bob, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22301f';
  ctx.beginPath(); ctx.arc(s.x + face * 4, s.y - 21 - bob, 1.9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(s.x, s.y - 27 - bob, 17, 5, face * -0.06, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#a06a33';
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y - 27 - bob);
  ctx.quadraticCurveTo(s.x, s.y - 44 - bob, s.x + 10, s.y - 27 - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d95f4b'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(s.x - 10, s.y - 29 - bob); ctx.lineTo(s.x + 10, s.y - 29 - bob); ctx.stroke();
  // Lantern held out front, the source of the light.
  const lx = s.x + face * 19, ly = s.y + 2 - bob + Math.sin(world.clock * 5) * 2;
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x + face * 8, s.y - 6 - bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#ffe9a3';
  roundRect(ctx, lx - 6, ly - 8, 12, 15, 3); ctx.fill();
  ctx.strokeStyle = '#6e5a26'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff8e1';
  ctx.beginPath(); ctx.arc(lx, ly, 3.4, 0, 6.29); ctx.fill();
}

function drawProps(ctx, world, cam) {
  // Fading footprints: where you have already walked.
  for (const t of world.trail) {
    const s = toScreen(cam, t.x, t.y);
    ctx.fillStyle = `rgba(90,70,45,${0.30 * Math.min(1, t.life / 3)})`;
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 8, 4.5, 2.8, 0, 0, 6.29); ctx.fill();
  }
  // Chalk marks the player dropped with the mouse.
  for (const c of world.chalk) {
    const s = toScreen(cam, c.x, c.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - 9, s.y - 9); ctx.lineTo(s.x + 9, s.y + 9);
    ctx.moveTo(s.x + 9, s.y - 9); ctx.lineTo(s.x - 9, s.y + 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(70,90,120,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, 6.29); ctx.stroke();
  }
  // Thorn snares.
  for (const snare of world.snares) {
    const s = toScreen(cam, snare.x, snare.y);
    ctx.strokeStyle = snare.sprung ? 'rgba(120,110,90,0.65)' : '#4d6b2f';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = snare.phase + i * 1.047;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 11);
      ctx.quadraticCurveTo(s.x + Math.cos(a + 0.7) * 8, s.y + Math.sin(a + 0.7) * 6 - 7,
        s.x + Math.cos(a + 1.3) * 14, s.y + Math.sin(a + 1.3) * 10);
      ctx.stroke();
      if (!snare.sprung) {
        ctx.fillStyle = '#7a9a4d';
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a + 0.7) * 8, s.y + Math.sin(a + 0.7) * 6 - 8, 2.4, 0, 6.29);
        ctx.fill();
      }
    }
  }
  // Compass pulse route: golden dots through the corridors.
  if (world.clock < world.pulseUntil && world.pulsePath.length > 1) {
    const fade = clamp((world.pulseUntil - world.clock) / 0.8, 0, 1);
    world.pulsePath.forEach((cell, i) => {
      const s = toScreen(cam, cell.x + 0.5, cell.y + 0.5);
      const r = 5 + Math.sin(world.clock * 6 - i * 0.55) * 1.8;
      ctx.fillStyle = `rgba(255,190,60,${0.92 * fade})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = `rgba(140,90,10,${fade})`;
      ctx.lineWidth = 1.6; ctx.stroke();
    });
  }
}

function drawLanternLight(ctx, world, cam) {
  const s = toScreen(cam, world.player.x, world.player.y);
  const dark = ctx.createRadialGradient(s.x, s.y, 130, s.x, s.y, 560);
  dark.addColorStop(0, 'rgba(12,18,26,0)');
  dark.addColorStop(0.55, 'rgba(12,18,26,0.18)');
  dark.addColorStop(1, 'rgba(10,15,24,0.62)');
  ctx.fillStyle = dark;
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  const warm = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 190);
  warm.addColorStop(0, 'rgba(255,214,120,0.30)');
  warm.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(84,60,140,${world.flash * 0.45})`;
    ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  }
}

// An edge arrow keeps the EXIT findable even off-screen.
function drawExitArrow(ctx, world, cam) {
  const open = world.shardsGot >= world.spec.shards;
  const s = toScreen(cam, world.exit.x + 0.5, world.exit.y + 0.5);
  const inside = s.x > PLAY.x + 46 && s.x < PLAY.x + PLAY.w - 46 && s.y > PLAY.y + 46 && s.y < PLAY.y + PLAY.h - 46;
  if (inside) return;
  const cx = PLAY.x + PLAY.w / 2, cy = PLAY.y + PLAY.h / 2;
  const ang = Math.atan2(s.y - cy, s.x - cx);
  const ex = clamp(s.x, PLAY.x + 52, PLAY.x + PLAY.w - 52);
  const ey = clamp(s.y, PLAY.y + 52, PLAY.y + PLAY.h - 52);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  ctx.fillStyle = open ? '#e8a33d' : 'rgba(120,110,92,0.92)';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-6, -13); ctx.lineTo(-1, 0); ctx.lineTo(-6, 13);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = open ? '#ffe9a3' : '#e8e2d2';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', ex, ey + 26);
}

export function drawPlayfield(ctx, world) {
  const cam = cameraFor(world);
  ctx.save();
  roundRect(ctx, PLAY.x, PLAY.y, PLAY.w, PLAY.h, 14);
  ctx.clip();
  drawFloor(ctx, world, cam);
  drawProps(ctx, world, cam);
  for (const shard of world.shards) drawShard(ctx, world, cam, shard);
  drawWalls(ctx, world, cam);
  drawExitGate(ctx, world, cam); // after the hedges, so the EXIT sign is never hidden
  for (const sentry of world.sentinels) drawSentinel(ctx, world, cam, sentry);
  drawPlayer(ctx, world, cam);
  for (const pt of world.particles) {
    const s = toScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(s.x, s.y, pt.size * CELL, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawLanternLight(ctx, world, cam);
  drawExitArrow(ctx, world, cam);
  // Message ribbon inside the playfield.
  if (world.clock < world.messageUntil && world.screen === 'play') {
    ctx.font = 'bold 19px Georgia, serif';
    const w = Math.min(PLAY.w - 60, ctx.measureText(world.message).width + 44);
    ctx.fillStyle = 'rgba(24,32,24,0.88)';
    roundRect(ctx, PLAY.x + (PLAY.w - w) / 2, PLAY.y + PLAY.h - 56, w, 40, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.8)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(world.message, PLAY.x + PLAY.w / 2, PLAY.y + PLAY.h - 35);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, PLAY.x, PLAY.y, PLAY.w, PLAY.h, 14); ctx.stroke();
  return cam;
}

function hudStat(ctx, x, label, value, colour = '#fff8e1') {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#cdbb8d';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText(label, x, 28);
  ctx.fillStyle = colour;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(value, x, 60);
}

export function drawHud(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, 76);
  grad.addColorStop(0, '#24301f');
  grad.addColorStop(1, '#18220f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, 76);
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(0, 74, VIEW.w, 2.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('INKBOUND ATLAS', 20, 36);
  ctx.fillStyle = '#e8dfc3';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`Garden ${world.levelIndex + 1}/5 · ${world.spec.name}`, 20, 60);
  hudStat(ctx, 330, 'TIME', formatTime(world.time), world.time > world.spec.par ? '#ffb08a' : '#fff8e1');
  hudStat(ctx, 460, 'STEPS', String(world.steps));
  hudStat(ctx, 580, 'SCORE', String(Math.round(world.score)));
  hudStat(ctx, 730, 'ATLAS', `${exploredPercent(world)}%`);
  // Sun-shard pips.
  ctx.fillStyle = '#cdbb8d';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('SUN-SHARDS', 850, 28);
  for (let i = 0; i < world.spec.shards; i++) {
    const x = 868 + i * 34, y = 48;
    ctx.fillStyle = i < world.shardsGot ? '#ffcf4d' : 'rgba(255,248,225,0.22)';
    ctx.strokeStyle = '#9a6a14'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 13); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 13); ctx.lineTo(x - 9, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  hudStat(ctx, 1060, 'COMPASS PULSES', String(world.pulses), world.pulses ? '#ffe9a3' : '#c98a7a');
}

function overlayPanel(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(12,18,14,0.55)';
  ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  const x = 150, y = 128, w = 580, h = 470;
  ctx.fillStyle = 'rgba(246,238,214,0.97)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,106,42,0.45)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x + 10, y + 10, w - 20, h - 20, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2c3a24';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(title, x + w / 2, y + 72);
  ctx.fillStyle = '#7a5c22';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(subtitle, x + w / 2, y + 104);
  return { x, y, w, h };
}

function overlayButton(ctx, label) {
  const b = OVERLAY_BUTTON;
  const grad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  grad.addColorStop(0, '#e8a33d');
  grad.addColorStop(1, '#c07f22');
  ctx.fillStyle = grad;
  roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function drawOverlay(ctx, world) {
  if (world.screen === 'play') return;
  if (world.screen === 'title') {
    const p = overlayPanel(ctx, 'Inkbound Atlas', 'the cartographer’s maze — chart it, then escape it');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#33402a';
    ctx.font = '20px Georgia, serif';
    const lines = [
      '◆  Gather every sun-shard to unchain the EXIT gate.',
      '✎  Your atlas (right) fills in as you explore —',
      '      blank ink is ground you have not walked.',
      '◉  Ink sentinels patrol the corridors. Caught?',
      '      Back to your last shard, +10 seconds.',
      '✕  Click to drop a chalk mark. Space: compass',
      '      pulse. Shift: sprint. WASD / arrows: walk.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, p.x + 62, p.y + 152 + i * 34));
    ctx.fillStyle = '#7a5c22';
    ctx.font = 'italic 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Five gardens, each larger and better guarded. Timed, counted, scored.', p.x + p.w / 2, p.y + 378);
    overlayButton(ctx, '▶  Begin charting');
    return;
  }
  if (world.screen === 'help' || world.screen === 'paused') {
    const p = overlayPanel(ctx, world.screen === 'paused' ? 'Paused' : 'How to play', 'the cartographer’s field notes');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#33402a';
    ctx.font = '18.5px Georgia, serif';
    const lines = [
      'WASD / arrow keys — walk the corridors',
      'Shift — sprint (watch the stamina bar)',
      'Mouse click — drop a chalk mark (right-click erases)',
      'Space / E — compass pulse: golden route, 3 seconds',
      'P — pause · R — restart garden · M — mute · H — help',
      '',
      'Sun-shards unchain the EXIT and restore a pulse.',
      'Thorn snares slow you and add 3 seconds.',
      'Sentinels send you to your last shard, +10 seconds.',
      'Score falls as time and steps grow — walk with intent.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, p.x + 56, p.y + 142 + i * 27));
    overlayButton(ctx, '▶  Keep walking');
    return;
  }
  if (world.screen === 'levelDone' || world.screen === 'victory') {
    const victory = world.screen === 'victory';
    const p = overlayPanel(ctx,
      victory ? 'Atlas Complete!' : `${world.spec.name} Charted!`,
      victory ? 'every garden mapped, every gate escaped' : 'the gate closes softly behind you');
    // Stars.
    for (let i = 0; i < 3; i++) {
      const x = p.x + p.w / 2 + (i - 1) * 72, y = p.y + 168;
      ctx.fillStyle = i < world.stars ? '#e8a33d' : 'rgba(120,110,92,0.35)';
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 13 : 30;
        const a = -Math.PI / 2 + k * Math.PI / 5;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = '#33402a';
    ctx.font = '22px Georgia, serif';
    ctx.textAlign = 'center';
    const rows = victory
      ? [`Total score  ${world.totalScore}`, `Total time  ${formatTime(world.totalTime)} · ${world.totalSteps} steps`,
         `Final garden  ${formatTime(world.time)} (par ${formatTime(world.spec.par)}) · atlas ${exploredPercent(world)}%`]
      : [`Time  ${formatTime(world.time)}  (par ${formatTime(world.spec.par)})`,
         `Steps  ${world.steps} · caught ${world.caught}× · atlas ${exploredPercent(world)}% filled`,
         `Garden score  ${world.score} · running total  ${world.totalScore}`];
    rows.forEach((row, i) => ctx.fillText(row, p.x + p.w / 2, p.y + 248 + i * 42));
    overlayButton(ctx, victory ? '↻  Chart it again' : '▶  Next garden');
  }
}
