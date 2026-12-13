// Bootstrap and input: keyboard walking, click-to-path, tools, screens.
import { DIRS } from './maze.js';
import { cellFromPoint, drawGame, panelButtons } from './render.js';
import { createState, pathTo, startLevel, tryStep, update, useHammer, usePulse, useShrine } from './state.js';
import { stageShot } from './shots.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const state = createState(seed);
try { state.unlocked = Math.min(4, Number(localStorage.getItem('sunken-garden-unlocked')) || 0); } catch { /* fresh */ }
if (params.get('shot')) stageShot(state, params.get('shot'), performance.now());
window.__garden = state; // handy for play-testing in devtools

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0], ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2], ArrowLeft: DIRS[3], KeyA: DIRS[3],
};
const held = new Set();

function advance(now) {
  if (state.screen === 'title') startLevel(state, state.levelIndex);
  else if (state.screen === 'levelDone') startLevel(state, state.levelIndex + 1);
  else if (state.screen === 'victory') { state.totalScore = 0; startLevel(state, 0); }
  else if (state.screen === 'drowned') startLevel(state, state.levelIndex);
  return now;
}

addEventListener('keydown', (event) => {
  const now = performance.now();
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    held.add(event.code);
    if (state.screen === 'play') { state.queue = []; tryStep(state, KEY_DIRS[event.code], now); }
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    if (state.screen !== 'play') advance(now);
  } else if (event.code === 'KeyQ') usePulse(state, now);
  else if (event.code === 'KeyE') useHammer(state, now);
  else if (event.code === 'KeyF') useShrine(state, now);
  else if (event.code === 'KeyR' && state.screen === 'play') startLevel(state, state.levelIndex);
  else if (event.code === 'KeyM') sound.toggleMute();
  else if (event.code === 'Escape') state.screen = 'title';
  else if (/^Digit[1-5]$/.test(event.code) && state.screen === 'title') {
    const index = Number(event.code.slice(5)) - 1;
    if (index <= state.unlocked) { startLevel(state, index); state.screen = 'title'; }
  }
});
addEventListener('keyup', (event) => held.delete(event.code));

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * 1280;
  const y = (event.clientY - rect.top) / rect.height * 800;
  const now = performance.now();
  if (state.screen === 'title') {
    for (let i = 0; i < 5; i++) {
      const bx = 318 + i * 132;
      if (x >= bx && x <= bx + 118 && y >= 532 && y <= 606 && i <= state.unlocked) {
        startLevel(state, i); state.screen = 'title'; return;
      }
    }
    if (y > 620) advance(now);
    return;
  }
  if (state.screen !== 'play') { advance(now); return; }
  for (const b of panelButtons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.id === 'pulse') usePulse(state, now);
      if (b.id === 'hammer') useHammer(state, now);
      if (b.id === 'restart') startLevel(state, state.levelIndex);
      if (b.id === 'menu') state.screen = 'title';
      return;
    }
  }
  const cell = cellFromPoint(state.maze, x, y);
  if (cell) pathTo(state, cell, now);
});

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  // Held keys keep walking the moment one step lands: no input lag.
  if (state.screen === 'play' && !state.anim && !state.queue.length && held.size) {
    tryStep(state, KEY_DIRS[[...held].at(-1)], now);
  }
  if (!params.get('shot')) update(state, now, dt);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
