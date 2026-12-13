// Run state and rules: keys, oil, tide, tools, shrines and scoring.
import { LEVELS } from './levels.js';
import { breakWall, cellAt, findPath, generateMaze, keyOf, openNeighbours } from './maze.js';
import { sound } from './audio.js';
import { geometryFor } from './render.js';

export function createState(seedBase = 20261213) {
  const state = {
    screen: 'title', seedBase, levelIndex: 0, unlocked: 0,
    totalScore: 0, particles: [], shake: 0, moving: false,
    queue: [], anim: null, lastResult: null, muted: false,
  };
  startLevel(state, 0);
  state.screen = 'title';
  return state;
}

export function startLevel(state, index) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.maze = generateMaze(state.level, state.seedBase + index * 7919);
  state.player = { ...state.maze.start, px: state.maze.start.x, py: state.maze.start.y, face: { x: 1, y: 0 } };
  state.explored = new Set();
  state.visited = new Set();
  state.trail = [];
  state.hasKey = false;
  state.moths = 0;
  state.mothTotal = state.maze.items.filter((i) => i.kind === 'moth').length;
  state.steps = 0;
  state.wrongTurns = 0;
  state.elapsed = 0;
  state.oil = state.level.oil;
  state.pulses = state.level.pulses;
  state.hammers = state.level.hammers;
  state.hint = [];
  state.hintUntil = 0;
  state.message = '';
  state.messageUntil = 0;
  state.score = 0;
  state.queue = [];
  state.anim = null;
  state.screen = 'play';
  revealAround(state, state.player.x, state.player.y, 2);
  state.visited.add(keyOf(state.player.x, state.player.y));
  return state;
}

export function revealAround(state, x, y, radius = 1) {
  // Lantern light spills one corridor over; the map keeps what it saw.
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows) {
      state.explored.add(keyOf(nx, ny));
    }
  }
}

export function say(state, message, now = performance.now(), ms = 2600) {
  state.message = message;
  state.messageUntil = now + ms;
}

export function burst(state, cell, color, count = 22) {
  const g = geometryFor(state.maze);
  const x = g.x + (cell.x + 0.5) * g.cell, y = g.y + (cell.y + 0.5) * g.cell;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 2.6;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7, r: 2 + Math.random() * 3.5, life: 1, color });
  }
}

export function tryStep(state, dir, now) {
  if (state.screen !== 'play' || state.anim) { if (state.anim) state.queue = [{ dir }]; return false; }
  state.player.face = { x: dir.x, y: dir.y };
  const { x, y } = state.player;
  if (cellAt(state.maze, x, y).walls[dir.name]) {
    state.shake = 5;
    sound.bump();
    return false;
  }
  const to = { x: x + dir.x, y: y + dir.y };
  if (to.x === state.maze.exit.x && to.y === state.maze.exit.y && !state.hasKey) {
    state.shake = 6;
    sound.locked();
    say(state, 'Locked. The sun-gate wants its key.', now);
    return false;
  }
  state.anim = { from: { x, y }, to, started: now, ms: 118 };
  state.moving = true;
  sound.step();
  return true;
}

export function arrive(state, cell, now) {
  state.player.x = cell.x; state.player.y = cell.y;
  state.player.px = cell.x; state.player.py = cell.y;
  state.steps++;
  state.oil = Math.max(0, state.oil - 0.22);
  const k = keyOf(cell.x, cell.y);
  const first = !state.visited.has(k);
  state.visited.add(k);
  if (first) state.trail.push({ ...cell });
  revealAround(state, cell.x, cell.y, state.oil > 18 ? 1 : 0);
  if (first && state.maze.deadEnds.has(k) && !(cell.x === state.maze.exit.x && cell.y === state.maze.exit.y)) {
    const treasure = state.maze.items.some((i) => !i.taken && i.x === cell.x && i.y === cell.y);
    if (!treasure) {
      state.wrongTurns++;
      state.oil = Math.max(0, state.oil - 6);
      state.elapsed += 5;
      say(state, 'A drowned dead end. −6 oil, the tide gains 5s.', now, 1900);
    }
  }
  for (const item of state.maze.items) {
    if (item.taken || item.x !== cell.x || item.y !== cell.y) continue;
    item.taken = true;
    if (item.kind === 'key') {
      state.hasKey = true; state.score += 400; sound.key();
      burst(state, cell, '#ffd60a', 36);
      say(state, '☀ The Sun Key! The EXIT gate will open now.', now, 3400);
    } else if (item.kind === 'moth') {
      state.moths++; state.score += 150; sound.moth();
      burst(state, cell, '#bdeffc', 18);
      say(state, `Moth rescued — ${state.moths} of ${state.mothTotal}.`, now, 1700);
    } else if (item.kind === 'oil') {
      state.oil = Math.min(100, state.oil + 34); sound.oil();
      burst(state, cell, '#f2c14e', 16);
      say(state, 'Lamp oil. The garden brightens.', now, 1700);
    } else if (item.kind === 'hammer') {
      state.hammers++; sound.oil();
      say(state, 'A mason’s hammer. Press E at a wall.', now, 2200);
    }
  }
  // Shrines never fire on their own — a junction shrine that teleported
  // every passer-by would seal routes. Standing on one, F swaps you.
  if (state.maze.shrines.some((pair) => pair.some((s) => s.x === cell.x && s.y === cell.y))) {
    say(state, '✦ A shrine. Press F to swap across the garden.', now, 2200);
  }
  if (state.player.x === state.maze.exit.x && state.player.y === state.maze.exit.y && state.hasKey) finishLevel(state, now);
}

export function finishLevel(state, now = performance.now()) {
  const timeLeft = Math.max(0, state.level.tideSeconds - state.elapsed);
  const mapPct = Math.round(state.explored.size / state.maze.cells.length * 100);
  state.score += 1000 + Math.round(timeLeft) * 4 + Math.round(state.oil) * 3 + mapPct * 2;
  state.lastResult = {
    time: state.elapsed, steps: state.steps, par: state.maze.parSteps,
    mapPct, moths: state.moths, mothTotal: state.mothTotal,
    wrongTurns: state.wrongTurns, score: state.score,
  };
  state.totalScore += state.score;
  state.score = 0;
  state.unlocked = Math.max(state.unlocked, Math.min(4, state.levelIndex + 1));
  state.screen = state.levelIndex === LEVELS.length - 1 ? 'victory' : 'levelDone';
  sound.win();
  burst(state, state.maze.exit, '#ffd60a', 70);
  try { localStorage.setItem('sunken-garden-unlocked', String(state.unlocked)); } catch { /* private mode */ }
  return now;
}

export function useShrine(state, now) {
  if (state.screen !== 'play' || state.anim) return;
  for (const pair of state.maze.shrines) {
    const hit = pair.findIndex((s) => s.x === state.player.x && s.y === state.player.y);
    if (hit < 0) continue;
    const other = pair[1 - hit];
    state.queue = [];
    state.player.x = other.x; state.player.y = other.y;
    state.player.px = other.x; state.player.py = other.y;
    state.visited.add(keyOf(other.x, other.y));
    state.trail.push({ ...other });
    revealAround(state, other.x, other.y, 2);
    sound.shrine();
    burst(state, other, '#2ee6c8', 36);
    say(state, '✦ The shrine swaps you across the garden.', now, 2400);
    return;
  }
  say(state, 'No shrine underfoot.', now, 1400);
}

export function usePulse(state, now) {
  if (state.screen !== 'play' || state.pulses <= 0) return;
  state.pulses--;
  const key = state.maze.items.find((i) => i.kind === 'key');
  const target = state.hasKey || !key ? state.maze.exit : key;
  const path = findPath(state.maze, state.player, target);
  state.hint = path.slice(0, 13);
  state.hintUntil = now + 7000;
  for (const cell of state.hint) revealAround(state, cell.x, cell.y, 0);
  sound.pulse();
  burst(state, state.player, '#ffd60a', 26);
  say(state, state.hasKey ? '◎ The pulse traces the way out.' : '◎ The pulse leans toward the Sun Key.', now, 2200);
}

export function useHammer(state, now) {
  if (state.screen !== 'play' || state.hammers <= 0) return;
  const face = state.player.face;
  const dirs = [
    { name: 'n', x: 0, y: -1, opposite: 's' }, { name: 'e', x: 1, y: 0, opposite: 'w' },
    { name: 's', x: 0, y: 1, opposite: 'n' }, { name: 'w', x: -1, y: 0, opposite: 'e' },
  ];
  const dir = dirs.find((d) => d.x === face.x && d.y === face.y) || dirs[1];
  if (breakWall(state.maze, state.player.x, state.player.y, dir)) {
    state.hammers--;
    state.shake = 10;
    state.score = Math.max(0, state.score - 60);
    sound.hammer();
    burst(state, { x: state.player.x + dir.x / 2, y: state.player.y + dir.y / 2 }, '#cbb89a', 30);
    revealAround(state, state.player.x + dir.x, state.player.y + dir.y, 1);
    say(state, '⚒ Stone gives way. A route of your own.', now, 2200);
  } else {
    say(state, 'No wall that way. Face one first.', now, 1800);
    sound.bump();
  }
}

export function pathTo(state, target, now) {
  if (state.screen !== 'play') return;
  if (!state.explored.has(keyOf(target.x, target.y))) {
    say(state, 'Unmapped. Walk closer, or spend a pulse.', now, 1800);
    return;
  }
  const path = findPath(state.maze, state.player, target);
  state.queue = path.slice(1).map((cell, i) => {
    const prev = path[i];
    return { dir: openNeighbours(state.maze, prev.x, prev.y).find((n) => n.x === cell.x && n.y === cell.y)?.dir };
  }).filter((s) => s.dir);
}

export function update(state, now, dt) {
  state.shake = Math.max(0, state.shake - dt * 28);
  for (const p of state.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.035; p.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  if (state.elapsed >= state.level.tideSeconds) {
    state.screen = 'drowned';
    sound.tide();
    return;
  }
  if (state.anim) {
    const t = Math.min(1, (now - state.anim.started) / state.anim.ms);
    const ease = 1 - (1 - t) * (1 - t);
    state.player.px = state.anim.from.x + (state.anim.to.x - state.anim.from.x) * ease;
    state.player.py = state.anim.from.y + (state.anim.to.y - state.anim.from.y) * ease;
    if (t >= 1) {
      const to = state.anim.to;
      state.anim = null;
      state.moving = false;
      arrive(state, to, now);
    }
  }
  if (!state.anim && state.queue.length && state.screen === 'play') {
    const next = state.queue.shift();
    if (!tryStep(state, next.dir, now)) state.queue = [];
  }
}
