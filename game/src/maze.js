// Maze generation (recursive backtracker + braiding), BFS distances and paths.
// A cell is { x, y, walls: [north, east, south, west] } — true means a wall stands.
import { makeRng } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2 },
  { dx: 1, dy: 0, wall: 1, opposite: 3 },
  { dx: 0, dy: 1, wall: 2, opposite: 0 },
  { dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function generateMaze(cols, rows, seed, braid = 0.08) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) cells.push({ x, y, walls: [true, true, true, true], visited: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braiding knocks out extra walls so loops exist and wrong turns can be escaped.
  for (const cell of cells) {
    if (rng() >= braid) continue;
    const standing = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!standing.length) continue;
    const d = standing[Math.floor(rng() * standing.length)];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }
  for (const cell of cells) delete cell.visited;
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const next = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (next) out.push(next);
  }
  return out;
}

// Breadth-first distances from one cell; -1 where unreachable.
export function bfsDistances(maze, from) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[from.y * maze.cols + from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur)) {
      const i = next.y * maze.cols + next.x;
      if (dist[i] !== -1) continue;
      dist[i] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Shortest open path between two cells, inclusive, or [] when none exists.
export function findPath(maze, from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur)) {
      if (prev.has(next)) continue;
      prev.set(next, cur);
      if (next === to) {
        const path = [to];
        let step = cur;
        while (step) { path.push(step); step = prev.get(step); }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

export function deadEnds(maze) {
  return maze.cells.filter((c) => c.walls.filter(Boolean).length === 3);
}
