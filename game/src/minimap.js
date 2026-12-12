// The atlas panel: a parchment map that fills in as the cartographer explores,
// plus the objective, stamina, legend, controls and clickable buttons.
import { PANEL } from './config.js';
import { clamp, hash2, formatTime } from './random.js';
import { exploredPercent } from './world.js';
import { roundRect } from './render.js';

export const PANEL_BUTTONS = [
  { id: 'pulse', label: '◎ Compass pulse', hint: 'Space', x: PANEL.x + 18, y: 640, w: 172, h: 46 },
  { id: 'pause', label: '❚❚ Pause', hint: 'P', x: PANEL.x + 202, y: 640, w: 84, h: 46 },
  { id: 'restart', label: '↻ Restart', hint: 'R', x: PANEL.x + 298, y: 640, w: 84, h: 46 },
];

const MAP = { x: PANEL.x + 18, y: 164, w: PANEL.w - 36, h: 286 };

function drawAtlasMap(ctx, world) {
  const { maze } = world;
  const cell = Math.min(MAP.w / maze.cols, MAP.h / maze.rows);
  const mw = cell * maze.cols, mh = cell * maze.rows;
  const ox = MAP.x + (MAP.w - mw) / 2, oy = MAP.y + (MAP.h - mh) / 2;

  // Parchment sheet with a torn-ink border.
  ctx.fillStyle = '#f3e9cd';
  roundRect(ctx, MAP.x - 6, MAP.y - 6, MAP.w + 12, MAP.h + 12, 10); ctx.fill();
  ctx.strokeStyle = '#a68a54'; ctx.lineWidth = 2.5; ctx.stroke();

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = world.explored[y * maze.cols + x];
      const px = ox + x * cell, py = oy + y * cell;
      if (!seen) {
        // Unexplored ground is a blot of dark ink, flecked like wet paper.
        const h = hash2(x, y, 99);
        ctx.fillStyle = h < 0.5 ? '#2e3448' : '#353c54';
        ctx.fillRect(px, py, cell + 0.6, cell + 0.6);
        if (h > 0.86) {
          ctx.fillStyle = 'rgba(200,205,230,0.5)';
          ctx.beginPath(); ctx.arc(px + cell * h, py + cell * (1 - h), 1.4, 0, 6.29); ctx.fill();
        }
        continue;
      }
      ctx.fillStyle = (x + y) % 2 ? '#f8f0d8' : '#efe2bd';
      ctx.fillRect(px, py, cell + 0.6, cell + 0.6);
    }
  }

  // Explored walls inked in.
  ctx.strokeStyle = '#3a4632';
  ctx.lineWidth = Math.max(2, cell * 0.30);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!world.explored[y * maze.cols + x]) continue;
      const cellWalls = maze.at(x, y).walls;
      const px = ox + x * cell, py = oy + y * cell;
      if (cellWalls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (cellWalls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (x === maze.cols - 1 && cellWalls[1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (y === maze.rows - 1 && cellWalls[2]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();

  // Compass pulse route on the atlas too.
  if (world.clock < world.pulseUntil) {
    ctx.fillStyle = '#e8a33d';
    for (const c of world.pulsePath) {
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2.2, cell * 0.20), 0, 6.29);
      ctx.fill();
    }
  }

  const seenAt = (x, y) => world.explored[Math.floor(y) * maze.cols + Math.floor(x)];

  // Chalk marks.
  ctx.strokeStyle = '#46648c';
  ctx.lineWidth = 2.2;
  for (const c of world.chalk) {
    const px = ox + c.x * cell, py = oy + c.y * cell, r = Math.max(3.5, cell * 0.30);
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }

  // Sun-shards once their ground is charted.
  for (const shard of world.shards) {
    if (shard.taken || !seenAt(shard.x, shard.y)) continue;
    const px = ox + shard.x * cell, py = oy + shard.y * cell;
    ctx.fillStyle = '#ffcf4d';
    ctx.strokeStyle = '#9a6a14'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py - cell * 0.42); ctx.lineTo(px + cell * 0.30, py);
    ctx.lineTo(px, py + cell * 0.42); ctx.lineTo(px - cell * 0.30, py);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // The EXIT star: charted ground reveals it, the pulse hints at it.
  const exitSeen = seenAt(world.exit.x + 0.5, world.exit.y + 0.5);
  if (exitSeen || world.clock < world.pulseUntil) {
    const px = ox + (world.exit.x + 0.5) * cell, py = oy + (world.exit.y + 0.5) * cell;
    ctx.fillStyle = world.shardsGot >= world.spec.shards ? '#e8a33d' : '#8a7a5c';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = (k % 2 ? 0.20 : 0.46) * cell + 2;
      const a = -Math.PI / 2 + k * Math.PI / 5;
      const vx = px + Math.cos(a) * r, vy = py + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // Sentinels only show on charted ground — the ink hides the rest.
  for (const sentry of world.sentinels) {
    if (!seenAt(sentry.x, sentry.y)) continue;
    ctx.fillStyle = '#4c3a6e';
    ctx.beginPath();
    ctx.arc(ox + sentry.x * cell, oy + sentry.y * cell, Math.max(3, cell * 0.26), 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ox + sentry.x * cell - 1.6, oy + sentry.y * cell - 1, 1.2, 0, 6.29);
    ctx.arc(ox + sentry.x * cell + 1.6, oy + sentry.y * cell - 1, 1.2, 0, 6.29);
    ctx.fill();
  }

  // The cartographer: a red arrow with a lantern halo.
  const px = ox + world.player.x * cell, py = oy + world.player.y * cell;
  const halo = ctx.createRadialGradient(px, py, 2, px, py, cell * 2.4);
  halo.addColorStop(0, 'rgba(255,217,122,0.55)');
  halo.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(px, py, cell * 2.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#d95f4b';
  ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.40), 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff8e1';
  ctx.beginPath(); ctx.arc(px, py, 2, 0, 6.29); ctx.fill();
}

export function drawPanel(ctx, world, mouse) {
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#2c3a24');
  grad.addColorStop(1, '#1d2917');
  ctx.fillStyle = grad;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('✎  YOUR ATLAS', PANEL.x + PANEL.w / 2, PANEL.y + 38);
  ctx.fillStyle = '#e8dfc3';
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillText('the map fills in as you explore', PANEL.x + PANEL.w / 2, PANEL.y + 62);

  drawAtlasMap(ctx, world);

  const open = world.shardsGot >= world.spec.shards;
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillStyle = open ? '#ffd97a' : '#f0e6c8';
  ctx.fillText(open
    ? '★ EXIT gate OPEN — reach the golden beacon!'
    : `◆ Sun-shards ${world.shardsGot}/${world.spec.shards} — EXIT gate chained`,
  PANEL.x + 20, 486);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = '#cfc39e';
  ctx.fillText(`Par ${formatTime(world.spec.par)} · atlas ${exploredPercent(world)}% charted · caught ${world.caught}×`,
    PANEL.x + 20, 512);

  // Stamina bar.
  ctx.fillStyle = '#cfc39e';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('SPRINT STAMINA (SHIFT)', PANEL.x + 20, 540);
  ctx.fillStyle = 'rgba(255,248,225,0.18)';
  roundRect(ctx, PANEL.x + 20, 548, PANEL.w - 40, 13, 6); ctx.fill();
  ctx.fillStyle = world.player.stamina > 0.25 ? '#7fae5f' : '#d95f4b';
  roundRect(ctx, PANEL.x + 20, 548, (PANEL.w - 40) * clamp(world.player.stamina, 0, 1), 13, 6); ctx.fill();

  // Legend, one glance each.
  ctx.font = '15px Georgia, serif';
  const legend = [
    ['#ff8a70', '● you'], ['#ffcf4d', '◆ sun-shard'], ['#e8a33d', '★ EXIT'],
    ['#b39ddb', '● sentinel'], ['#9fc2e8', '✕ your chalk'],
  ];
  let lx = PANEL.x + 20;
  for (const [colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.fillText(label, lx, 592);
    lx += ctx.measureText(label).width + 18;
  }
  ctx.fillStyle = '#cfc39e';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText('WASD walk · click = chalk mark · H help · M mute', PANEL.x + 20, 618);

  for (const button of PANEL_BUTTONS) {
    const hover = mouse && mouse.x >= button.x && mouse.x <= button.x + button.w &&
      mouse.y >= button.y && mouse.y <= button.y + button.h;
    const disabled = button.id === 'pulse' && world.pulses <= 0;
    ctx.fillStyle = disabled ? 'rgba(120,110,92,0.55)' : hover ? '#e8a33d' : 'rgba(246,238,214,0.14)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 11); ctx.fill();
    ctx.strokeStyle = hover && !disabled ? '#ffe9a3' : 'rgba(255,217,122,0.65)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = hover && !disabled ? '#33270e' : '#fff3c4';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 21);
    ctx.font = '11.5px Verdana, sans-serif';
    ctx.fillStyle = hover && !disabled ? '#5c4512' : '#cdbb8d';
    ctx.fillText(button.hint, button.x + button.w / 2, button.y + 38);
    ctx.textAlign = 'left';
  }
}
