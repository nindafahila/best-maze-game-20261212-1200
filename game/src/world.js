// World state for one run: level setup, movement and wall collision, sentinels,
// pickups, snares, chalk marks, the explored atlas, timer, steps and score.
import { LEVELS, THEMES, SCORE, PLAYER } from './config.js';
import { generateMaze, bfsDistances, findPath, deadEnds } from './maze.js';
import { makeRng, clamp, dist2 } from './random.js';

export function createWorld(seed = 20261212) {
  const world = {
    seed, levelIndex: 0, screen: 'title', // title | play | paused | help | levelDone | victory
    totalScore: 0, totalTime: 0, totalSteps: 0, clock: 0,
    message: '', messageUntil: 0, flash: 0, shake: 0,
  };
  startLevel(world, 0);
  return world;
}

export function startLevel(world, levelIndex) {
  const spec = LEVELS[levelIndex];
  const seed = world.seed + levelIndex * 7919;
  const rng = makeRng(seed ^ 0x9e3779b9);
  const maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  const start = maze.at(0, spec.rows - 1);
  const dist = bfsDistances(maze, start);

  // The exit is the farthest cell from the start: worth finding, never next door.
  let exit = start;
  for (const cell of maze.cells)
    if (dist[cell.y * spec.cols + cell.x] > dist[exit.y * spec.cols + exit.x]) exit = cell;

  // Sun-shards hide in far dead ends, spread apart so the route bends.
  const ends = deadEnds(maze)
    .filter((c) => c !== start && c !== exit && dist[c.y * spec.cols + c.x] > 8)
    .sort((a, b) => dist[b.y * spec.cols + b.x] - dist[a.y * spec.cols + a.x]);
  const shards = [];
  for (const cell of ends) {
    if (shards.length >= spec.shards) break;
    if (shards.some((s) => dist2(s.x, s.y, cell.x, cell.y) < 36)) continue;
    shards.push({ x: cell.x + 0.5, y: cell.y + 0.5, cell, taken: false, phase: rng() * 6.28 });
  }
  while (shards.length < spec.shards) { // sparse mazes: fall back to far cells
    const cell = maze.cells[Math.floor(rng() * maze.cells.length)];
    if (cell === start || cell === exit || shards.some((s) => s.cell === cell)) continue;
    shards.push({ x: cell.x + 0.5, y: cell.y + 0.5, cell, taken: false, phase: rng() * 6.28 });
  }

  const snares = [];
  let guard = 0;
  while (snares.length < spec.snares && guard++ < 400) {
    const cell = maze.cells[Math.floor(rng() * maze.cells.length)];
    if (dist[cell.y * spec.cols + cell.x] < 6 || cell === exit) continue;
    if (shards.some((s) => s.cell === cell) || snares.some((s) => s.cell === cell)) continue;
    snares.push({ x: cell.x + 0.5, y: cell.y + 0.5, cell, sprung: false, phase: rng() * 6.28 });
  }

  // Ink sentinels patrol a real corridor route between two far cells.
  const sentinels = [];
  for (let i = 0; i < spec.sentinels; i++) {
    const far = maze.cells.filter((c) => dist[c.y * spec.cols + c.x] > spec.cols * 0.7);
    const a = far[Math.floor(rng() * far.length)] || exit;
    const b = far[Math.floor(rng() * far.length)] || start;
    const route = findPath(maze, a, b);
    sentinels.push({
      route: route.length > 4 ? route : findPath(maze, start, exit),
      at: rng() * 10, dir: 1, speed: 1.15 + levelIndex * 0.16 + rng() * 0.25,
      x: a.x + 0.5, y: a.y + 0.5, phase: rng() * 6.28,
    });
  }

  Object.assign(world, {
    levelIndex, spec, theme: THEMES[levelIndex], maze, start, exit, shards, snares, sentinels,
    player: { x: start.x + 0.5, y: start.y + 0.5, cellX: start.x, cellY: start.y, face: 1, moving: 0, stamina: 1 },
    checkpoint: { x: start.x + 0.5, y: start.y + 0.5 },
    explored: new Uint8Array(spec.cols * spec.rows),
    chalk: [], pulses: 3, pulsePath: [], pulseUntil: 0,
    time: 0, steps: 0, score: SCORE.start, shardsGot: 0, caught: 0,
    trail: [], particles: [], finished: false, stars: 0,
  });
  revealAround(world, world.player.x, world.player.y);
  say(world, `Find ${spec.shards} sun-shards, then reach the EXIT gate.`);
  return world;
}

export function say(world, text, seconds = 4) {
  world.message = text;
  world.messageUntil = world.clock + seconds;
}

export function revealAround(world, px, py, radius = 2.35) {
  const { maze, explored } = world;
  const x0 = Math.max(0, Math.floor(px - radius - 1)), x1 = Math.min(maze.cols - 1, Math.ceil(px + radius));
  const y0 = Math.max(0, Math.floor(py - radius - 1)), y1 = Math.min(maze.rows - 1, Math.ceil(py + radius));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      if (dist2(x + 0.5, y + 0.5, px, py) <= radius * radius) explored[y * maze.cols + x] = 1;
}

export function exploredPercent(world) {
  let seen = 0;
  for (const v of world.explored) seen += v;
  return Math.round((seen / world.explored.length) * 100);
}

// Circle-vs-wall-segments test over the cells around a point.
function blocked(world, x, y) {
  const r = PLAYER.radius;
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let gy = cy - 1; gy <= cy + 1; gy++) {
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      const cell = world.maze.at(gx, gy);
      if (!cell) continue; // outside the maze: the border cells' own walls stand guard
      const segs = [];
      if (cell.walls[0]) segs.push([gx, gy, gx + 1, gy]);
      if (cell.walls[1]) segs.push([gx + 1, gy, gx + 1, gy + 1]);
      if (cell.walls[2]) segs.push([gx, gy + 1, gx + 1, gy + 1]);
      if (cell.walls[3]) segs.push([gx, gy, gx, gy + 1]);
      for (const [ax, ay, bx, by] of segs) {
        const vx = bx - ax, vy = by - ay;
        const t = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1);
        if (dist2(x, y, ax + vx * t, ay + vy * t) < r * r) return true;
      }
    }
  }
  return false;
}

export function burst(world, x, y, colour, count = 16, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + world.clock;
    world.particles.push({
      x, y, vx: Math.cos(a) * speed * (0.4 + (i % 5) / 6), vy: Math.sin(a) * speed * (0.4 + (i % 5) / 6),
      life: 0.7, maxLife: 0.7, colour, size: 0.05 + (i % 3) * 0.02,
    });
  }
}

// One simulation step. input = { dx, dy, sprint } in -1..1; events collects sound cues.
export function updateWorld(world, dt, input, events = []) {
  if (world.screen !== 'play') return events;
  world.clock += dt;
  world.time += dt;
  world.score += SCORE.perSecond * dt;
  const p = world.player;

  const len = Math.hypot(input.dx, input.dy) || 1;
  const wantSprint = input.sprint && (input.dx || input.dy) && p.stamina > 0.02;
  p.stamina = clamp(p.stamina + (wantSprint ? -dt * 0.42 : dt * 0.30), 0, 1);
  let speed = wantSprint ? PLAYER.sprint : PLAYER.walk;
  const inSnare = world.snares.some((s) => !s.sprung && dist2(p.x, p.y, s.x, s.y) < 0.16);
  if (inSnare) speed *= 0.45;

  const vx = (input.dx / len) * speed * dt;
  const vy = (input.dy / len) * speed * dt;
  if (vx && !blocked(world, p.x + vx, p.y)) p.x += vx;
  if (vy && !blocked(world, p.x, p.y + vy)) p.y += vy;
  p.moving = (input.dx || input.dy) ? Math.min(1, p.moving + dt * 8) : Math.max(0, p.moving - dt * 8);
  if (input.dx) p.face = input.dx > 0 ? 1 : -1;

  const cellX = Math.floor(p.x), cellY = Math.floor(p.y);
  if (cellX !== p.cellX || cellY !== p.cellY) {
    p.cellX = cellX; p.cellY = cellY;
    world.steps++;
    world.score += SCORE.perStep;
    world.trail.push({ x: p.x, y: p.y, life: 6 });
    if (world.trail.length > 90) world.trail.shift();
  }
  revealAround(world, p.x, p.y);

  for (const s of world.snares) {
    if (!s.sprung && dist2(p.x, p.y, s.x, s.y) < 0.10) {
      s.sprung = true;
      world.score += SCORE.snare;
      world.time += 3;
      world.shake = 0.35;
      burst(world, s.x, s.y, '#7a9a4d', 10, 1.1);
      say(world, 'Thorn snare! +3s on the clock.');
      events.push('snare');
    }
  }

  for (const shard of world.shards) {
    if (shard.taken || dist2(p.x, p.y, shard.x, shard.y) > 0.22) continue;
    shard.taken = true;
    world.shardsGot++;
    world.score += SCORE.shard;
    world.pulses++;
    world.checkpoint = { x: shard.x, y: shard.y };
    burst(world, shard.x, shard.y, '#ffd97a', 26, 2.0);
    events.push('shard');
    say(world, world.shardsGot >= world.spec.shards
      ? 'The EXIT gate is open — follow the golden beacon!'
      : `Sun-shard ${world.shardsGot}/${world.spec.shards}. The atlas remembers this place.`);
  }

  for (const sentry of world.sentinels) {
    sentry.at += sentry.dir * sentry.speed * dt;
    if (sentry.at >= sentry.route.length - 1) { sentry.at = sentry.route.length - 1; sentry.dir = -1; }
    if (sentry.at <= 0) { sentry.at = 0; sentry.dir = 1; }
    const i = Math.floor(sentry.at);
    const a = sentry.route[i], b = sentry.route[Math.min(i + 1, sentry.route.length - 1)];
    const f = sentry.at - i;
    sentry.x = a.x + 0.5 + (b.x - a.x) * f;
    sentry.y = a.y + 0.5 + (b.y - a.y) * f;
    if (world.clock > (world.graceUntil || 0) && dist2(p.x, p.y, sentry.x, sentry.y) < 0.20) {
      world.graceUntil = world.clock + 2.5; // a breath after each catch, never a chain
      world.caught++;
      world.score += SCORE.caught;
      world.time += 10;
      world.flash = 0.6;
      world.shake = 0.6;
      burst(world, p.x, p.y, '#3b2d5c', 30, 2.2);
      p.x = world.checkpoint.x; p.y = world.checkpoint.y;
      p.cellX = Math.floor(p.x); p.cellY = Math.floor(p.y);
      revealAround(world, p.x, p.y);
      say(world, 'An ink sentinel caught you! Back to your last shard, +10s.');
      events.push('caught');
    }
  }

  if (world.shardsGot >= world.spec.shards &&
      dist2(p.x, p.y, world.exit.x + 0.5, world.exit.y + 0.5) < 0.30) {
    finishLevel(world);
    events.push('exit');
  }

  for (const t of world.trail) t.life -= dt;
  world.trail = world.trail.filter((t) => t.life > 0);
  for (const pt of world.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  world.flash = Math.max(0, world.flash - dt);
  world.shake = Math.max(0, world.shake - dt);
  world.score = Math.max(0, world.score);
  return events;
}

export function finishLevel(world) {
  world.finished = true;
  const parBonus = Math.max(0, Math.round((world.spec.par - world.time) * 12));
  world.score = Math.round(world.score) + parBonus + exploredPercent(world) * 6;
  world.stars = world.time <= world.spec.par ? 3 : world.time <= world.spec.par * 1.6 ? 2 : 1;
  world.totalScore += world.score;
  world.totalTime += world.time;
  world.totalSteps += world.steps;
  burst(world, world.exit.x + 0.5, world.exit.y + 0.5, '#ffd97a', 60, 3);
  world.screen = world.levelIndex >= LEVELS.length - 1 ? 'victory' : 'levelDone';
}

// Compass pulse: a golden dotted route to the nearest shard, or the open exit.
export function compassPulse(world, events = []) {
  if (world.screen !== 'play') return false;
  if (world.pulses <= 0) { say(world, 'No compass pulses left — sun-shards restore one.'); return false; }
  const from = world.maze.at(Math.floor(world.player.x), Math.floor(world.player.y));
  const targets = world.shardsGot >= world.spec.shards
    ? [world.exit]
    : world.shards.filter((s) => !s.taken).map((s) => s.cell);
  let best = null;
  for (const target of targets) {
    const path = findPath(world.maze, from, target);
    if (path.length && (!best || path.length < best.length)) best = path;
  }
  if (!best) return false;
  world.pulses--;
  world.score = Math.max(0, world.score + SCORE.pulse);
  world.pulsePath = best;
  world.pulseUntil = world.clock + 3.2;
  for (const cell of best) world.explored[cell.y * world.maze.cols + cell.x] = 1;
  say(world, 'Compass pulse: the golden route fades in 3 seconds.');
  events.push('pulse');
  return true;
}

export function dropChalk(world, x, y) {
  const cell = world.maze.at(Math.floor(x), Math.floor(y));
  if (!cell) return false;
  world.chalk = world.chalk.filter((c) => !(Math.floor(c.x) === cell.x && Math.floor(c.y) === cell.y));
  world.chalk.push({ x: cell.x + 0.5, y: cell.y + 0.5 });
  if (world.chalk.length > 14) world.chalk.shift();
  say(world, 'Chalk mark dropped — it shows on your atlas too.', 2);
  return true;
}

export function eraseChalk(world, x, y) {
  const before = world.chalk.length;
  world.chalk = world.chalk.filter((c) => dist2(c.x, c.y, x, y) > 0.8);
  return world.chalk.length !== before;
}
