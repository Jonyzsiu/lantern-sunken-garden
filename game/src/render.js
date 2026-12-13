// All drawing: the stone garden, lantern light, filling map and screens.
import { cellAt, keyOf } from './maze.js';
import { hash2 } from './random.js';
import { LEVELS } from './levels.js';

export const W = 1280, H = 800;
const BOARD = { x: 30, y: 88, w: 892, h: 682 };
const PANEL = { x: 942, y: 88, w: 308, h: 682 };

export function geometryFor(maze) {
  const cell = Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows);
  return {
    cell,
    x: BOARD.x + (BOARD.w - cell * maze.cols) / 2,
    y: BOARD.y + (BOARD.h - cell * maze.rows) / 2,
  };
}

export function cellFromPoint(maze, px, py) {
  const g = geometryFor(maze);
  const x = Math.floor((px - g.x) / g.cell), y = Math.floor((py - g.y) / g.cell);
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows ? { x, y } : null;
}

export function panelButtons() {
  return [
    { id: 'pulse', x: PANEL.x + 18, y: 492, w: 132, h: 62 },
    { id: 'hammer', x: PANEL.x + 160, y: 492, w: 132, h: 62 },
    { id: 'restart', x: PANEL.x + 18, y: 700, w: 132, h: 42 },
    { id: 'menu', x: PANEL.x + 160, y: 700, w: 132, h: 42 },
  ];
}

const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export { fmtTime };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 'bold', family = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawBackdrop(ctx, state, now) {
  const p = state.level.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d2b36');
  grad.addColorStop(0.55, p.deep);
  grad.addColorStop(1, '#051017');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Fireflies drifting over the drowned hedges.
  for (let i = 0; i < 70; i++) {
    const x = (hash2(i, 7, 3) * W + Math.sin(now / 2400 + i) * 14 + W) % W;
    const y = hash2(i, 13, 5) * H + Math.cos(now / 3100 + i * 2) * 8;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(now / 900 + i * 1.7));
    ctx.fillStyle = i % 5 ? '#ffe9a3' : '#8fe3cf';
    ctx.beginPath(); ctx.arc(x, y, i % 7 ? 1.4 : 2.2, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloors(ctx, state, g) {
  const { maze, level } = state, p = level.palette, c = g.cell;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#08181f';
  roundRect(ctx, g.x - 14, g.y - 14, c * maze.cols + 28, c * maze.rows + 28, 18); ctx.fill();
  ctx.restore();
  for (const cell of maze.cells) {
    const seen = state.explored.has(keyOf(cell.x, cell.y));
    const x = g.x + cell.x * c, y = g.y + cell.y * c;
    ctx.fillStyle = seen ? p.floor : p.floorDim;
    ctx.fillRect(x, y, c + 0.5, c + 0.5);
    if (seen) {
      // Worn flagstones, puddles and fallen petals, fixed by hash.
      ctx.strokeStyle = 'rgba(90,70,45,.20)'; ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, c - 5, c - 5);
      const h = hash2(cell.x, cell.y, maze.seed);
      if (h > 0.78) {
        ctx.fillStyle = 'rgba(38,116,140,.35)';
        ctx.beginPath(); ctx.ellipse(x + c * (0.3 + h * 0.4), y + c * 0.68, c * 0.24, c * 0.1, 0.3, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(190,235,240,.5)'; ctx.stroke();
      } else if (h < 0.2) {
        ctx.fillStyle = 'rgba(214,120,140,.55)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(x + c * hash2(cell.x, i, 9), y + c * hash2(i, cell.y, 4), 3.2, 1.7, i, 0, 7);
          ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = `rgba(255,255,255,${0.02 + hash2(cell.x, cell.y, 2) * 0.035})`;
      ctx.fillRect(x, y, c, c);
    }
  }
}

function wallSegments(maze, g) {
  const segments = [], c = g.cell;
  for (const cell of maze.cells) {
    const x = g.x + cell.x * c, y = g.y + cell.y * c;
    if (cell.walls.n) segments.push([x, y, x + c, y, cell]);
    if (cell.walls.w) segments.push([x, y, x, y + c, cell]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([x, y + c, x + c, y + c, cell]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([x + c, y, x + c, y + c, cell]);
  }
  return segments;
}

function drawWalls(ctx, state, g) {
  const p = state.level.palette, c = g.cell;
  const segments = wallSegments(state.maze, g);
  ctx.lineCap = 'round';
  const pass = (width, style, dy = 0) => {
    ctx.lineWidth = width; ctx.strokeStyle = style;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1 + dy); ctx.lineTo(x2, y2 + dy); }
    ctx.stroke();
  };
  pass(c * 0.34, 'rgba(0,0,0,.42)', c * 0.07);   // cast shadow
  pass(c * 0.32, p.wall);                          // stone body
  pass(c * 0.19, p.wallTop, -c * 0.035);           // lit crown
  pass(Math.max(1.4, c * 0.045), 'rgba(230,255,240,.34)', -c * 0.09);
  // Moss and tiny white flowers along the crowns.
  for (const [x1, y1, x2, y2, cell] of segments) {
    for (let i = 0; i < 3; i++) {
      const t = hash2(cell.x * 3 + i, cell.y, x1 === x2 ? 11 : 17);
      if (t < 0.58) continue;
      const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t - c * 0.05;
      ctx.fillStyle = p.moss;
      ctx.beginPath(); ctx.arc(x, y, 2 + t * 3.4, 0, 7); ctx.fill();
      if (t > 0.9) { ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x + 3, y - 3, 2, 0, 7); ctx.fill(); }
    }
  }
}

function drawTrailAndHint(ctx, state, g, now) {
  const c = g.cell, centre = (cell) => [g.x + (cell.x + 0.5) * c, g.y + (cell.y + 0.5) * c];
  // Chalk footprints: where you have actually walked.
  ctx.fillStyle = 'rgba(70,95,105,.55)';
  for (const cell of state.trail) {
    const [x, y] = centre(cell);
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, c * 0.07), 0, 7); ctx.fill();
  }
  if (state.hint.length > 1 && now < state.hintUntil) {
    ctx.save();
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = Math.max(3, c * 0.13);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([2, c * 0.28]); ctx.lineDashOffset = -now / 28;
    ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 12;
    ctx.beginPath();
    state.hint.forEach((cell, i) => { const [x, y] = centre(cell); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.restore();
  }
}

function drawKey(ctx, x, y, s, now) {
  const bob = Math.sin(now / 320) * 2;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(-0.6);
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = s * 0.13; ctx.shadowColor = '#ffcf3f'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(-s * 0.24, 0, s * 0.2, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.05, 0); ctx.lineTo(s * 0.38, 0);
  ctx.moveTo(s * 0.22, 0); ctx.lineTo(s * 0.22, s * 0.18);
  ctx.moveTo(s * 0.38, 0); ctx.lineTo(s * 0.38, s * 0.24); ctx.stroke();
  ctx.restore();
}

function drawMoth(ctx, x, y, s, now, phase) {
  const flap = 0.55 + Math.abs(Math.sin(now / 140 + phase)) * 0.65;
  ctx.save(); ctx.translate(x, y + Math.sin(now / 420 + phase) * 3);
  ctx.shadowColor = '#c9f7ff'; ctx.shadowBlur = 10;
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#bdeffc' : '#8fd8ef';
    ctx.beginPath(); ctx.ellipse(side * s * 0.2 * flap, -s * 0.08, s * 0.24 * flap, s * 0.15, side * -0.55, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * s * 0.16 * flap, s * 0.13, s * 0.17 * flap, s * 0.11, side * 0.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#31566b';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.07, s * 0.2, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function drawItems(ctx, state, g, now) {
  const c = g.cell;
  for (const pair of state.maze.shrines) for (const s of pair) {
    if (!state.explored.has(keyOf(s.x, s.y))) continue;
    const x = g.x + (s.x + 0.5) * c, y = g.y + (s.y + 0.5) * c;
    ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 3; ctx.shadowColor = '#2ee6c8'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y, c * 0.3 + Math.sin(now / 300) * 2, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, c * 0.17, now / 600, now / 600 + 4.4); ctx.stroke();
    ctx.shadowBlur = 0;
    text(ctx, '✦', x, y, c * 0.34, '#d9fff6', 'center');
  }
  for (const item of state.maze.items) {
    if (item.taken || !state.explored.has(keyOf(item.x, item.y))) continue;
    const x = g.x + (item.x + 0.5) * c, y = g.y + (item.y + 0.5) * c;
    if (item.kind === 'key') { drawKey(ctx, x, y, c * 0.95, now); text(ctx, 'KEY', x, y + c * 0.42, 10, '#7a5510', 'center'); }
    if (item.kind === 'moth') drawMoth(ctx, x, y, c * 0.85, now, item.x * 2 + item.y);
    if (item.kind === 'oil') {
      ctx.fillStyle = '#b85c1e'; roundRect(ctx, x - c * 0.13, y - c * 0.2, c * 0.26, c * 0.42, 6); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - c * 0.07, y - c * 0.3, c * 0.14, c * 0.12);
      text(ctx, '◆', x, y + 2, c * 0.28, '#ffe9a3', 'center');
    }
    if (item.kind === 'hammer') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.7);
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(-2.5, -c * 0.05, 5, c * 0.42);
      ctx.fillStyle = '#5d6d7a'; roundRect(ctx, -c * 0.24, -c * 0.24, c * 0.48, c * 0.2, 4); ctx.fill();
      ctx.restore();
    }
  }
}

function drawExit(ctx, state, g, now) {
  const c = g.cell, e = state.maze.exit;
  const x = g.x + e.x * c, y = g.y + e.y * c;
  const glow = ctx.createRadialGradient(x + c / 2, y + c / 2, 2, x + c / 2, y + c / 2, c * 1.5);
  glow.addColorStop(0, 'rgba(255,214,10,.85)'); glow.addColorStop(1, 'rgba(255,214,10,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - c, y - c, c * 3, c * 3);
  // A golden garden arch, barred until the Sun Key turns.
  ctx.fillStyle = state.hasKey ? '#ffe9a3' : '#6b5320';
  ctx.beginPath();
  ctx.moveTo(x + c * 0.18, y + c * 0.94);
  ctx.lineTo(x + c * 0.18, y + c * 0.42);
  ctx.arc(x + c / 2, y + c * 0.42, c * 0.32, Math.PI, 0);
  ctx.lineTo(x + c * 0.82, y + c * 0.94);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffcf3f'; ctx.lineWidth = 4; ctx.stroke();
  if (!state.hasKey) {
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 3.5;
    for (let i = 0; i < 4; i++) {
      const bx = x + c * (0.3 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(bx, y + c * 0.2); ctx.lineTo(bx, y + c * 0.94); ctx.stroke();
    }
    ctx.fillStyle = '#ffcf3f'; roundRect(ctx, x + c * 0.38, y + c * 0.52, c * 0.24, c * 0.22, 4); ctx.fill();
    ctx.fillStyle = '#3a2c08'; ctx.beginPath(); ctx.arc(x + c / 2, y + c * 0.63, 3.4, 0, 7); ctx.fill();
  } else {
    text(ctx, '☀', x + c / 2, y + c * 0.55, c * 0.5, '#b87700', 'center');
  }
  ctx.fillStyle = '#17303a'; roundRect(ctx, x + c * 0.02, y - 9, c * 0.96, 20, 10); ctx.fill();
  text(ctx, 'EXIT', x + c / 2, y + 1, 13, '#ffd60a', 'center');
  const s = state.maze.start;
  text(ctx, '⚑', g.x + (s.x + 0.5) * c, g.y + (s.y + 0.5) * c, c * 0.5, '#c94f4f', 'center');
}

function drawKeeper(ctx, state, g, now) {
  const c = g.cell;
  const x = g.x + (state.player.px + 0.5) * c, y = g.y + (state.player.py + 0.5) * c;
  const radius = c * (1.4 + state.oil / 55) + Math.sin(now / 260) * 4;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, radius);
  glow.addColorStop(0, 'rgba(255,226,150,.78)');
  glow.addColorStop(0.45, 'rgba(255,196,86,.30)');
  glow.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  const bob = state.moving ? Math.abs(Math.sin(now / 85)) * 3 : Math.sin(now / 600) * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + c * 0.36, c * 0.26, c * 0.09, 0, 0, 7); ctx.fill();
  // Teal cloak, cream hood, and the lantern held toward the facing wall.
  ctx.fillStyle = '#146b6b';
  ctx.beginPath();
  ctx.moveTo(x, y - c * 0.4 - bob);
  ctx.quadraticCurveTo(x + c * 0.34, y - c * 0.05, x + c * 0.27, y + c * 0.38);
  ctx.quadraticCurveTo(x, y + c * 0.28, x - c * 0.27, y + c * 0.38);
  ctx.quadraticCurveTo(x - c * 0.34, y - c * 0.05, x, y - c * 0.4 - bob);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#f3dfc2';
  ctx.beginPath(); ctx.arc(x, y - c * 0.24 - bob, c * 0.16, 0, 7); ctx.fill();
  ctx.fillStyle = '#21333d';
  const f = state.player.face;
  ctx.beginPath(); ctx.arc(x + f.x * 4 - 4, y - c * 0.24 - bob + f.y * 3, 2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + f.x * 4 + 4, y - c * 0.24 - bob + f.y * 3, 2, 0, 7); ctx.fill();
  const lx = x + (f.x || 1) * c * 0.36, ly = y + c * 0.05 + f.y * c * 0.22 - bob;
  ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x + c * 0.14, y); ctx.lineTo(lx, ly - c * 0.16); ctx.stroke();
  ctx.fillStyle = '#ffdf7e'; ctx.shadowColor = '#ffd60a'; ctx.shadowBlur = 18;
  roundRect(ctx, lx - c * 0.11, ly - c * 0.15, c * 0.22, c * 0.3, 5); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#6b4d12'; ctx.stroke();
  text(ctx, '✦', lx, ly, c * 0.24, '#b87700', 'center');
}

function drawTide(ctx, state, g, now) {
  const frac = Math.min(1, state.elapsed / state.level.tideSeconds);
  if (frac < 0.45) return;
  const c = g.cell, bottom = g.y + c * state.maze.rows + 12;
  const height = (frac - 0.45) / 0.55 * c * 2.2;
  ctx.fillStyle = 'rgba(24,130,170,.42)';
  ctx.beginPath(); ctx.moveTo(g.x - 12, bottom);
  for (let x = g.x - 12; x <= g.x + c * state.maze.cols + 12; x += 18) {
    ctx.lineTo(x, bottom - height + Math.sin(x / 46 + now / 420) * 5);
  }
  ctx.lineTo(g.x + c * state.maze.cols + 12, bottom); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(190,240,250,.75)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawHeader(ctx, state) {
  text(ctx, 'LANTERN OF THE SUNKEN GARDEN', 30, 30, 25, '#f6e7c8');
  text(ctx, state.level.name, 31, 62, 16, '#8fe3cf', 'left', 'normal');
  const mapPct = Math.round(state.explored.size / state.maze.cells.length * 100);
  const stats = [
    ['TIME', fmtTime(state.elapsed), '#ffffff'],
    ['TIDE IN', fmtTime(Math.max(0, state.level.tideSeconds - state.elapsed)), state.level.tideSeconds - state.elapsed < 45 ? '#ff7b6b' : '#7fd4ef'],
    ['STEPS', String(state.steps), '#ffffff'],
    ['MAP', `${mapPct}%`, '#a7e8b0'],
    ['SCORE', String(state.score + state.totalScore), '#ffd60a'],
  ];
  stats.forEach(([label, value, color], i) => {
    const x = 500 + i * 151;
    ctx.fillStyle = 'rgba(8,28,38,.82)'; roundRect(ctx, x, 12, 138, 62, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(143,227,207,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, label, x + 69, 29, 11, '#9fc3c9', 'center');
    text(ctx, value, x + 69, 55, 25, color, 'center', 'bold', 'Verdana, sans-serif');
  });
}

function drawMinimap(ctx, state) {
  const { maze } = state;
  text(ctx, 'GARDEN MAP — fills as you walk', PANEL.x + 18, 112, 13, '#9fc3c9');
  const box = { x: PANEL.x + 18, y: 128, w: 272, h: 196 };
  ctx.fillStyle = '#06141b'; roundRect(ctx, box.x - 5, box.y - 5, box.w + 10, box.h + 10, 10); ctx.fill();
  const c = Math.min(box.w / maze.cols, box.h / maze.rows);
  const ox = box.x + (box.w - c * maze.cols) / 2, oy = box.y + (box.h - c * maze.rows) / 2;
  for (const cell of maze.cells) {
    if (!state.explored.has(keyOf(cell.x, cell.y))) continue;
    ctx.fillStyle = state.visited.has(keyOf(cell.x, cell.y)) ? '#e8d3a2' : '#4d7a80';
    ctx.fillRect(ox + cell.x * c, oy + cell.y * c, c, c);
    ctx.strokeStyle = '#102a35'; ctx.lineWidth = Math.max(1.2, c * 0.18);
    const x = ox + cell.x * c, y = oy + cell.y * c;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + c, y); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + c); }
    if (cell.walls.s) { ctx.moveTo(x, y + c); ctx.lineTo(x + c, y + c); }
    if (cell.walls.e) { ctx.moveTo(x + c, y); ctx.lineTo(x + c, y + c); }
    ctx.stroke();
  }
  const dot = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cell.x + 0.5) * c, oy + (cell.y + 0.5) * c, r, 0, 7); ctx.fill();
  };
  dot(maze.exit, '#ffd60a', 5.5);
  const key = maze.items.find((i) => i.kind === 'key');
  if (key && !key.taken && state.explored.has(keyOf(key.x, key.y))) dot(key, '#ff9f1c', 4.5);
  dot(state.player, '#ffffff', 5);
  ctx.strokeStyle = '#146b6b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ox + (state.player.x + 0.5) * c, oy + (state.player.y + 0.5) * c, 5, 0, 7); ctx.stroke();
}

function drawPanel(ctx, state, now) {
  ctx.fillStyle = 'rgba(7,25,34,.90)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(143,227,207,.38)'; ctx.lineWidth = 1.5; ctx.stroke();
  drawMinimap(ctx, state);
  const x = PANEL.x + 18;
  text(ctx, state.hasKey ? '☀  Key in hand — reach the EXIT' : '🔒  Find the Sun Key first', x, 356, 17, state.hasKey ? '#ffd60a' : '#f6e7c8');
  text(ctx, state.level.lesson, x, 382, 13.5, '#a9c8cc', 'left', 'normal');
  // Lantern oil: wrong turns and wandering visibly cost light.
  text(ctx, 'LANTERN OIL', x, 414, 11, '#9fc3c9');
  ctx.fillStyle = '#102a35'; roundRect(ctx, x, 426, 272, 16, 8); ctx.fill();
  const oilFrac = Math.max(0, Math.min(1, state.oil / 100));
  ctx.fillStyle = oilFrac < 0.25 ? '#ff7b6b' : '#f2c14e';
  if (oilFrac > 0.01) { roundRect(ctx, x, 426, 272 * oilFrac, 16, 8); ctx.fill(); }
  text(ctx, `🦋 moths ${state.moths}/${state.mothTotal}`, x, 464, 16, '#bdeffc');
  text(ctx, `↩ wrong turns ${state.wrongTurns}`, x + 142, 464, 15, '#f0b8a0');
  const labels = {
    pulse: ['◎ PULSE', `Q · ${state.pulses} left · hint trail`],
    hammer: ['⚒ HAMMER', `E · ${state.hammers} left · break wall`],
    restart: ['↻ Restart', ''], menu: ['☰ Gardens', ''],
  };
  for (const b of panelButtons()) {
    const spent = (b.id === 'pulse' && !state.pulses) || (b.id === 'hammer' && !state.hammers);
    ctx.fillStyle = spent ? 'rgba(40,55,62,.8)' : b.h > 50 ? '#14505a' : 'rgba(20,55,68,.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = spent ? '#3a4a52' : '#2ee6c8'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, labels[b.id][0], b.x + b.w / 2, b.y + (b.h > 50 ? 22 : 21), b.h > 50 ? 17 : 15, spent ? '#71838c' : '#eafff8', 'center');
    if (labels[b.id][1]) text(ctx, labels[b.id][1], b.x + b.w / 2, b.y + 45, 10.5, '#9fc3c9', 'center', 'normal', 'Verdana, sans-serif');
  }
  text(ctx, 'WASD / arrows walk · click a corridor', x, 584, 13.5, '#cfe6e2', 'left', 'normal');
  text(ctx, 'to path there · F on a shrine ✦ swaps you', x, 606, 13.5, '#cfe6e2', 'left', 'normal');
  text(ctx, 'Dead end first visit: −6 oil, +5s tide.', x, 634, 13, '#f0b8a0', 'left', 'normal');
  text(ctx, `Garden ${state.levelIndex + 1} of 5   ·   seed ${state.maze.seed}`, x, 668, 12.5, '#7fa3ab', 'left', 'normal');
  LEVELS.forEach((_, i) => {
    ctx.fillStyle = i < state.levelIndex ? '#58a06b' : i === state.levelIndex ? '#ffd60a' : '#2a4652';
    ctx.beginPath(); ctx.arc(x + 218 + i * 15, 668, 5, 0, 7); ctx.fill();
  });
  if (state.message && now < state.messageUntil) {
    ctx.fillStyle = 'rgba(5,18,25,.92)';
    const w = Math.min(760, 40 + state.message.length * 10.5);
    roundRect(ctx, 476 - w / 2, 716, w, 48, 24); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, state.message, 476, 740, 19, '#ffe9a3', 'center');
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, state, now) {
  drawBackdrop(ctx, state, now);
  const g = geometryFor(state.maze);
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  drawFloors(ctx, state, g);
  drawTrailAndHint(ctx, state, g, now);
  drawWalls(ctx, state, g);
  drawItems(ctx, state, g, now);
  drawExit(ctx, state, g, now); // gate and its EXIT sign sit over the stone
  drawKeeper(ctx, state, g, now);
  drawTide(ctx, state, g, now);
  ctx.restore();
  drawParticles(ctx, state);
  drawHeader(ctx, state);
  drawPanel(ctx, state, now);
  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'levelDone') drawLevelDone(ctx, state);
  if (state.screen === 'victory') drawVictory(ctx, state, now);
  if (state.screen === 'drowned') drawDrowned(ctx, state);
}

function veil(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(4,14,20,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, state, now) {
  veil(ctx, 0.66);
  ctx.fillStyle = 'rgba(7,28,38,.94)';
  roundRect(ctx, 240, 86, 800, 628, 28); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '✦', 640, 140, 40, '#ffd60a', 'center');
  text(ctx, 'LANTERN OF THE', 640, 192, 30, '#8fe3cf', 'center');
  text(ctx, 'SUNKEN GARDEN', 640, 242, 62, '#f6e7c8', 'center');
  text(ctx, 'Five drowned mazes. One locked sun-gate each. The tide does not wait.', 640, 292, 18, '#cfe6e2', 'center', 'normal');
  const rows = [
    ['🔑', 'Hunt the Sun Key in a far dead end, then escape'],
    ['🗺', 'Your map fills as you walk — chalk marks your trail'],
    ['◎ ⚒', 'Pulse for a hint trail, hammer through one wall'],
    ['🦋 ✦', 'Rescue moths, swap places at shrines, mind the oil'],
  ];
  rows.forEach(([icon, line], i) => {
    text(ctx, icon, 360, 348 + i * 42, 21, '#ffd60a', 'center');
    text(ctx, line, 405, 348 + i * 42, 18, '#e6f2ee', 'left', 'normal');
  });
  LEVELS.forEach((level, i) => {
    const x = 318 + i * 132;
    ctx.fillStyle = i <= state.unlocked ? '#14505a' : 'rgba(35,50,58,.85)';
    roundRect(ctx, x, 532, 118, 74, 14); ctx.fill();
    ctx.strokeStyle = i === state.levelIndex ? '#ffd60a' : '#2e5a66'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, ['I', 'II', 'III', 'IV', 'V'][i], x + 59, 556, 24, '#ffd60a', 'center');
    text(ctx, level.short.split(' ').slice(-1)[0], x + 59, 586, 12, '#cfe6e2', 'center');
  });
  const pulse = 1 + Math.sin(now / 380) * 0.02;
  ctx.save(); ctx.translate(640, 662); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#f2c14e'; roundRect(ctx, -170, -27, 340, 54, 27); ctx.fill();
  text(ctx, '▶   LIGHT THE LANTERN', 0, 1, 20, '#33240a', 'center');
  ctx.restore();
  text(ctx, 'Enter to play · 1–5 choose a garden · M mute', 640, 706, 13, '#7fa3ab', 'center', 'normal');
}

function statRows(ctx, state, cx, y) {
  const r = state.lastResult;
  const rows = [
    ['Time', fmtTime(r.time)], ['Steps', `${r.steps}  (par ${r.par})`],
    ['Map explored', `${r.mapPct}%`], ['Moths rescued', `${r.moths}/${r.mothTotal}`],
    ['Wrong turns', String(r.wrongTurns)], ['Garden score', String(r.score)],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, cx - 190, y + i * 38, 17, '#a9c8cc', 'left', 'normal');
    text(ctx, v, cx + 190, y + i * 38, 19, '#ffffff', 'right');
  });
}

function drawLevelDone(ctx, state) {
  veil(ctx, 0.62);
  ctx.fillStyle = 'rgba(7,28,38,.95)';
  roundRect(ctx, 360, 130, 560, 540, 26); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '☀', 640, 196, 58, '#ffd60a', 'center');
  text(ctx, 'THE GATE OPENS', 640, 252, 38, '#f6e7c8', 'center');
  text(ctx, `${state.level.short} escaped, lantern still lit.`, 640, 292, 17, '#8fe3cf', 'center', 'normal');
  statRows(ctx, state, 640, 348);
  ctx.fillStyle = '#f2c14e'; roundRect(ctx, 470, 592, 340, 52, 26); ctx.fill();
  text(ctx, `▶  NEXT: ${LEVELS[state.levelIndex + 1].short.toUpperCase()}`, 640, 618, 18, '#33240a', 'center');
}

function drawVictory(ctx, state, now) {
  veil(ctx, 0.58);
  for (let i = 0; i < 46; i++) {
    const x = (hash2(i, 3, 8) * W + now / 22 * (0.4 + hash2(i, 5, 2))) % W;
    const y = (hash2(i, 9, 6) * H + now / 14) % H;
    drawMoth(ctx, x, y, 30, now, i * 1.3);
  }
  ctx.fillStyle = 'rgba(7,28,38,.95)';
  roundRect(ctx, 330, 104, 620, 592, 28); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '☀ ✦ ☀', 640, 168, 42, '#ffd60a', 'center');
  text(ctx, 'THE GARDEN BREATHES AGAIN', 640, 224, 36, '#f6e7c8', 'center');
  text(ctx, 'All five sun-gates open. The moths follow you home.', 640, 264, 17, '#8fe3cf', 'center', 'normal');
  statRows(ctx, state, 640, 322);
  text(ctx, 'TOTAL SCORE', 640, 566, 13, '#9fc3c9', 'center');
  text(ctx, String(state.totalScore), 640, 602, 46, '#ffd60a', 'center', 'bold', 'Verdana, sans-serif');
  ctx.fillStyle = '#f2c14e'; roundRect(ctx, 470, 638, 340, 46, 23); ctx.fill();
  text(ctx, '↻  WALK IT AGAIN', 640, 661, 17, '#33240a', 'center');
}

function drawDrowned(ctx, state) {
  veil(ctx, 0.7);
  ctx.fillStyle = 'rgba(6,24,38,.96)';
  roundRect(ctx, 370, 210, 540, 380, 26); ctx.fill();
  ctx.strokeStyle = '#2a7fbe'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '≈ ≈ ≈', 640, 282, 44, '#7fd4ef', 'center');
  text(ctx, 'THE TIDE TOOK THE PATH', 640, 342, 34, '#f6e7c8', 'center');
  text(ctx, `You mapped ${Math.round(state.explored.size / state.maze.cells.length * 100)}% and rescued ${state.moths} moths.`, 640, 390, 17, '#a9c8cc', 'center', 'normal');
  text(ctx, 'The lantern relights. The garden remembers nothing.', 640, 422, 15, '#7fa3ab', 'center', 'normal');
  ctx.fillStyle = '#f2c14e'; roundRect(ctx, 480, 470, 320, 52, 26); ctx.fill();
  text(ctx, '↻  TRY THIS GARDEN AGAIN', 640, 496, 17, '#33240a', 'center');
}
