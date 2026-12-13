// Maze generation, pathfinding and fair item placement.
import { makeRandom, shuffled } from './random.js';

export const DIRS = [
  { name: 'n', x: 0, y: -1, opposite: 's' },
  { name: 'e', x: 1, y: 0, opposite: 'w' },
  { name: 's', x: 0, y: 1, opposite: 'n' },
  { name: 'w', x: -1, y: 0, opposite: 'e' },
];

export const keyOf = (x, y) => `${x},${y}`;
export const inside = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const cellAt = (maze, x, y) => maze.cells[y * maze.cols + x];

function knockThrough(maze, x, y, dir) {
  const nx = x + dir.x, ny = y + dir.y;
  if (!inside(maze, nx, ny)) return false;
  cellAt(maze, x, y).walls[dir.name] = false;
  cellAt(maze, nx, ny).walls[dir.opposite] = false;
  return true;
}

export function generateMaze(level, seed) {
  const random = makeRandom(seed);
  const maze = {
    cols: level.cols, rows: level.rows, seed,
    cells: Array.from({ length: level.cols * level.rows }, (_, i) => ({
      x: i % level.cols, y: Math.floor(i / level.cols),
      walls: { n: true, e: true, s: true, w: true },
    })),
    start: { x: 0, y: level.rows - 1 },
    exit: { x: level.cols - 1, y: 0 },
  };
  // Recursive backtracker, iterative so big gardens never blow the stack.
  const seen = new Set([keyOf(maze.start.x, maze.start.y)]);
  const stack = [{ ...maze.start }];
  while (stack.length) {
    const here = stack[stack.length - 1];
    const options = shuffled(DIRS, random).filter((d) => {
      const nx = here.x + d.x, ny = here.y + d.y;
      return inside(maze, nx, ny) && !seen.has(keyOf(nx, ny));
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[0];
    knockThrough(maze, here.x, here.y, dir);
    const next = { x: here.x + dir.x, y: here.y + dir.y };
    seen.add(keyOf(next.x, next.y));
    stack.push(next);
  }
  // Braid in a few loops: later gardens offer real route choices.
  let opened = 0, guard = 0;
  while (opened < level.loops && guard++ < 900) {
    const x = 1 + Math.floor(random() * (level.cols - 2));
    const y = 1 + Math.floor(random() * (level.rows - 2));
    const dir = DIRS[Math.floor(random() * 4)];
    if (cellAt(maze, x, y).walls[dir.name] && knockThrough(maze, x, y, dir)) opened++;
  }
  maze.solution = findPath(maze, maze.start, maze.exit);
  placeItems(maze, level, random);
  return maze;
}

export function openNeighbours(maze, x, y) {
  return DIRS
    .filter((d) => !cellAt(maze, x, y).walls[d.name] && inside(maze, x + d.x, y + d.y))
    .map((d) => ({ x: x + d.x, y: y + d.y, dir: d }));
}

export function findPath(maze, from, to) {
  const came = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [{ ...from }];
  while (queue.length) {
    const here = queue.shift();
    if (here.x === to.x && here.y === to.y) break;
    for (const next of openNeighbours(maze, here.x, here.y)) {
      const k = keyOf(next.x, next.y);
      if (!came.has(k)) { came.set(k, here); queue.push({ x: next.x, y: next.y }); }
    }
  }
  if (!came.has(keyOf(to.x, to.y))) return [];
  const path = [];
  let here = { ...to };
  while (here) { path.unshift(here); here = came.get(keyOf(here.x, here.y)); }
  return path;
}

export function distancesFrom(maze, from) {
  const dist = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [{ ...from }];
  while (queue.length) {
    const here = queue.shift();
    for (const next of openNeighbours(maze, here.x, here.y)) {
      const k = keyOf(next.x, next.y);
      if (!dist.has(k)) { dist.set(k, dist.get(keyOf(here.x, here.y)) + 1); queue.push(next); }
    }
  }
  return dist;
}

function placeItems(maze, level, random) {
  const onSolution = new Set(maze.solution.map((c) => keyOf(c.x, c.y)));
  const dist = distancesFrom(maze, maze.start);
  const deadEnds = maze.cells
    .filter((c) => openNeighbours(maze, c.x, c.y).length === 1)
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y))
    .filter((c) => !(c.x === maze.exit.x && c.y === maze.exit.y));
  // The Sun Key sits in a far dead end off the solution: the exit is
  // locked, so a beeline is never enough and the map earns its keep.
  const keyCandidates = deadEnds
    .filter((c) => !onSolution.has(keyOf(c.x, c.y)))
    .sort((a, b) => (dist.get(keyOf(b.x, b.y)) || 0) - (dist.get(keyOf(a.x, a.y)) || 0));
  const keyCell = keyCandidates[Math.floor(random() * Math.min(3, keyCandidates.length))] || deadEnds[0];
  const used = new Set([keyOf(keyCell.x, keyCell.y), keyOf(maze.start.x, maze.start.y), keyOf(maze.exit.x, maze.exit.y)]);
  const free = (list) => shuffled(list.filter((c) => !used.has(keyOf(c.x, c.y))), random);
  const take = (list, n) => free(list).slice(0, n).map((c) => { used.add(keyOf(c.x, c.y)); return { x: c.x, y: c.y }; });

  maze.items = [{ kind: 'key', x: keyCell.x, y: keyCell.y }];
  for (const c of take(deadEnds, level.moths)) maze.items.push({ kind: 'moth', ...c });
  const junctions = maze.cells.filter((c) => openNeighbours(maze, c.x, c.y).length >= 3);
  for (const c of take(junctions, 2)) maze.items.push({ kind: 'oil', ...c });
  for (const c of take(deadEnds, 1)) maze.items.push({ kind: 'hammer', ...c });
  maze.shrines = [];
  for (let i = 0; i < level.shrines; i++) {
    const pair = take(junctions, 2);
    if (pair.length === 2) maze.shrines.push(pair);
  }
  maze.deadEnds = new Set(deadEnds.map((c) => keyOf(c.x, c.y)));
  maze.parSteps = maze.solution.length + (dist.get(keyOf(keyCell.x, keyCell.y)) || 0);
}

export function breakWall(maze, x, y, dir) {
  if (!cellAt(maze, x, y).walls[dir.name]) return false;
  return knockThrough(maze, x, y, dir);
}
