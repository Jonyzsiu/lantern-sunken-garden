// Screenshot scenes (?shot=cover|title|deep|victory): each one is reached
// by really walking the maze through the game's own rules, so the map,
// trail, oil and counters are exactly what that run earned.
import { findPath } from './maze.js';
import { arrive, say, startLevel, usePulse } from './state.js';

function walkTo(state, target, now, maxSteps = 999) {
  let taken = 0;
  while ((state.player.x !== target.x || state.player.y !== target.y) && taken < maxSteps && state.screen === 'play') {
    const path = findPath(state.maze, state.player, target);
    if (path.length < 2) break;
    state.player.face = { x: path[1].x - path[0].x, y: path[1].y - path[0].y };
    arrive(state, path[1], now);
    taken++;
  }
  return taken;
}

function nearestMoths(state, now, count) {
  for (let i = 0; i < count; i++) {
    const moths = state.maze.items.filter((m) => m.kind === 'moth' && !m.taken);
    if (!moths.length) return;
    moths.sort((a, b) => findPath(state.maze, state.player, a).length - findPath(state.maze, state.player, b).length);
    walkTo(state, moths[0], now);
  }
}

export function stageShot(state, name, now) {
  if (name === 'title') {
    startLevel(state, 1);
    nearestMoths(state, now, 2);
    state.elapsed = state.steps * 1.3;
    state.unlocked = 2;
    state.screen = 'title';
  } else if (name === 'deep') {
    startLevel(state, 3);
    nearestMoths(state, now, 3);
    const key = state.maze.items.find((i) => i.kind === 'key');
    walkTo(state, key, now, Math.floor(findPath(state.maze, state.player, key).length * 0.55));
    state.elapsed = state.steps * 1.45;
    usePulse(state, now);
    say(state, '◎ The pulse leans toward the Sun Key.', now, 60000);
  } else if (name === 'victory') {
    for (let level = 0; level < 5; level++) {
      startLevel(state, level);
      nearestMoths(state, now, 2);
      walkTo(state, state.maze.items.find((i) => i.kind === 'key'), now);
      state.elapsed = state.steps * 1.25;
      walkTo(state, state.maze.exit, now);
    }
  } else {
    // Cover: mid-run in the Fern Galleries, key in hand, hint lit.
    startLevel(state, 1);
    // Two honest wrong turns first: empty dead ends cost oil and tide.
    const empty = [...state.maze.deadEnds]
      .map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; })
      .filter((c) => !state.maze.items.some((i) => i.x === c.x && i.y === c.y))
      .sort((a, b) => findPath(state.maze, state.player, a).length - findPath(state.maze, state.player, b).length);
    for (const cell of empty.slice(0, 2)) walkTo(state, cell, now);
    nearestMoths(state, now, 3);
    walkTo(state, state.maze.items.find((i) => i.kind === 'key'), now);
    const toExit = findPath(state.maze, state.player, state.maze.exit);
    walkTo(state, state.maze.exit, now, Math.max(4, Math.floor(toExit.length * 0.42)));
    state.elapsed = state.steps * 1.32;
    usePulse(state, now);
    say(state, '☀ Key in hand — follow the pulse to the EXIT.', now, 60000);
  }
  state.particles = [];
  state.shake = 0;
  if (state.hint.length) state.hintUntil = now + 600000;
  return state;
}
