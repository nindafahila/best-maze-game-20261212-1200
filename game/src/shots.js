// Deterministic screenshot scenes (?shot=cover|gate|pulse|win&seed=7).
// Each stages a real game state through the same world functions play uses,
// then main.js freezes the clock so the render is stable.
import { startLevel, revealAround, say } from './world.js';
import { findPath } from './maze.js';

// Walk the true solution partway: the atlas fills along the walked route,
// chalk marks land at turns, and the counters tell the story of the run.
function walkSolution(world, fraction) {
  const path = findPath(world.maze, world.start, world.exit);
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    revealAround(world, path[i].x + 0.5, path[i].y + 0.5, 2.1);
    if (i > 2 && i % 9 === 0) world.chalk.push({ x: path[i].x + 0.5, y: path[i].y + 0.5 });
  }
  const here = path[upto - 1];
  world.player.x = here.x + 0.5;
  world.player.y = here.y + 0.5;
  world.player.cellX = here.x;
  world.player.cellY = here.y;
  world.player.moving = 1;
  world.steps = upto + 17;
  return path;
}

function placeSentinelNear(world, dx, dy) {
  const sentry = world.sentinels[0];
  if (!sentry) return;
  sentry.x = world.player.x + dx;
  sentry.y = world.player.y + dy;
  revealAround(world, sentry.x, sentry.y, 1.6);
}

export function stageShot(world, shot) {
  world.screen = 'play';
  if (shot === 'cover') {
    startLevel(world, 0);
    world.clock = 42;
    walkSolution(world, 0.52);
    world.shards[0].taken = true;
    world.shardsGot = 1;
    world.time = 83;
    world.score = 6120;
    world.pulses = 3;
    placeSentinelNear(world, 3.4, -2.2);
    say(world, 'Sun-shard 1/3 — the atlas fills in as you explore.', 999);
  } else if (shot === 'gate') {
    startLevel(world, 1);
    world.clock = 97;
    const path = walkSolution(world, 0.94);
    for (const shard of world.shards) shard.taken = true;
    world.shardsGot = world.spec.shards;
    // Stand a few corridors from the open gate so it fills the frame.
    const near = path[Math.max(0, path.length - 5)];
    world.player.x = near.x + 0.5;
    world.player.y = near.y + 0.5;
    revealAround(world, world.exit.x + 0.5, world.exit.y + 0.5, 3.2);
    world.time = 118;
    world.steps = path.length + 31;
    world.score = 7480;
    placeSentinelNear(world, -4.2, 2.4);
    say(world, 'The EXIT gate is open — follow the golden beacon!', 999);
  } else if (shot === 'pulse') {
    startLevel(world, 3);
    world.clock = 161;
    walkSolution(world, 0.46);
    world.shards[0].taken = true;
    world.shards[1].taken = true;
    world.shardsGot = 2;
    world.time = 154;
    world.score = 5890;
    world.pulses = 2;
    // A live compass pulse: golden route to the next shard, atlas inked along it.
    const from = world.maze.at(world.player.cellX, world.player.cellY);
    const target = world.shards.find((s) => !s.taken);
    world.pulsePath = findPath(world.maze, from, target.cell);
    world.pulseUntil = world.clock + 99;
    for (const cell of world.pulsePath) world.explored[cell.y * world.maze.cols + cell.x] = 1;
    placeSentinelNear(world, 2.6, 2.8);
    say(world, 'Compass pulse: the golden route fades in 3 seconds.', 999);
  } else if (shot === 'win') {
    startLevel(world, 2);
    world.clock = 210;
    walkSolution(world, 1);
    for (const shard of world.shards) shard.taken = true;
    world.shardsGot = world.spec.shards;
    world.player.x = world.exit.x + 0.5;
    world.player.y = world.exit.y + 0.5;
    world.time = 142;
    world.steps = 231;
    world.score = 8930;
    world.stars = 3;
    world.totalScore = 21460;
    world.screen = 'levelDone';
  }
  return world;
}
