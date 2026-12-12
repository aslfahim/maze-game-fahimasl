// Canvas art.
// One job: draw the lantern-lit stone maze, the fog, the HUD, the
// filling minimap, and the finish celebration. No game rules here.

import { VIEW, BOARD, PANEL, COLORS, RULES } from './config.js';
import { cellKey, hash2 } from './random.js';
import { boardOrigin } from './input.js';
import { exploredFraction } from './world.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawBackdrop(ctx, run) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1c1233');
  g.addColorStop(0.55, '#120b22');
  g.addColorStop(1, '#0a0616');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting dust motes in the dark.
  ctx.fillStyle = 'rgba(242,193,78,0.35)';
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 7, run.seed) * VIEW.width;
    const y = (hash2(i, 13, run.seed) * VIEW.height + run.time * (4 + i % 5)) % VIEW.height;
    ctx.globalAlpha = 0.12 + 0.25 * Math.abs(Math.sin(run.time * 0.7 + i));
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, run) {
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.brass;
  ctx.font = '900 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN LABYRINTH', 24, 30);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('LEVEL ' + run.level + ' · ' + run.spec.name.toUpperCase(), 26, 54);

  const stats = [
    { label: 'LANTERN TIME', value: formatClock(run.timeLeft), x: 470, danger: run.timeLeft <= 15 },
    { label: 'STEPS', value: String(run.steps), x: 660 },
    { label: 'SCORE', value: String(run.score), x: 800 },
    { label: 'MAP', value: Math.round(exploredFraction(run) * 100) + '%', x: 960 },
    { label: 'KEYS / CHALK', value: run.keysHeld + ' / ' + run.chalk, x: 1090 },
  ];
  for (const s of stats) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.label, s.x, 18);
    const pulse = s.danger ? 0.65 + 0.35 * Math.sin(run.time * 9) : 1;
    ctx.fillStyle = s.danger ? 'rgba(255,107,107,' + pulse + ')' : COLORS.text;
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillText(s.value, s.x, 45);
  }
  // Lantern-oil bar under the timer.
  const frac = Math.max(0, Math.min(1, run.timeLeft / run.spec.seconds));
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, 470, 60, 150, 6, 3); ctx.fill();
  ctx.fillStyle = run.timeLeft <= 15 ? COLORS.danger : COLORS.brass;
  rr(ctx, 470, 60, 150 * frac, 6, 3); ctx.fill();
}

function drawFloor(ctx, run, ox, oy, cs) {
  const p = run.player;
  for (let y = 0; y < run.maze.rows; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      const dist = Math.hypot(x - p.px, y - p.py);
      const lit = Math.max(0, 1 - dist / (RULES.lanternCells + 1.5));
      ctx.fillStyle = (x + y) % 2 ? COLORS.floorA : COLORS.floorB;
      ctx.fillRect(ox + x * cs, oy + y * cs, cs + 1, cs + 1);
      if (lit > 0.02) {
        ctx.fillStyle = 'rgba(255,176,92,' + (lit * 0.34) + ')';
        ctx.fillRect(ox + x * cs, oy + y * cs, cs + 1, cs + 1);
      }
      // A worn stone speck or two, fixed per cell.
      const h = hash2(x, y, run.seed + run.level);
      if (h > 0.55) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(ox + (x + 0.25 + h * 0.5) * cs, oy + (y + 0.3 + h * 0.4) * cs, cs * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function wallSegment(ctx, x1, y1, x2, y2, cs) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.wallDark;
  ctx.lineWidth = cs * 0.30;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = cs * 0.20;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = COLORS.wallTop;
  ctx.lineWidth = cs * 0.07;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - cs * 0.045); ctx.lineTo(x2, y2 - cs * 0.045); ctx.stroke();
}

function drawWalls(ctx, run, ox, oy, cs) {
  const { cells, cols, rows } = run.maze;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const c = cells[y][x];
      const px = ox + x * cs, py = oy + y * cs;
      if (c.walls.n) wallSegment(ctx, px, py, px + cs, py, cs);
      if (c.walls.w) wallSegment(ctx, px, py, px, py + cs, cs);
      if (x === cols - 1 && c.walls.e) wallSegment(ctx, px + cs, py, px + cs, py + cs, cs);
      if (y === rows - 1 && c.walls.s) wallSegment(ctx, px, py + cs, px + cs, py + cs, cs);
    }
  }
}

function drawChalkMarks(ctx, run, ox, oy, cs) {
  ctx.strokeStyle = COLORS.chalk;
  ctx.lineWidth = Math.max(2, cs * 0.07);
  ctx.lineCap = 'round';
  ctx.font = '900 ' + Math.max(10, cs * 0.34) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [k, n] of run.chalkMarks) {
    const [x, y] = k.split(',').map(Number);
    const cx = ox + (x + 0.5) * cs, cy = oy + (y + 0.5) * cs, r = cs * 0.24;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
    ctx.fillStyle = COLORS.chalk;
    ctx.fillText(String(n), cx + r * 1.15, cy - r * 1.05);
    ctx.globalAlpha = 1;
  }
}

export function drawKeyIcon(ctx, cx, cy, size, color) {
  ctx.strokeStyle = color || COLORS.brass;
  ctx.lineWidth = size * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - size * 0.28, cy, size * 0.30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.02, cy);
  ctx.lineTo(cx + size * 0.55, cy);
  ctx.moveTo(cx + size * 0.34, cy);
  ctx.lineTo(cx + size * 0.34, cy + size * 0.30);
  ctx.moveTo(cx + size * 0.55, cy);
  ctx.lineTo(cx + size * 0.55, cy + size * 0.38);
  ctx.stroke();
}

function drawPickups(ctx, run, ox, oy, cs) {
  const bob = Math.sin(run.time * 3.2) * cs * 0.05;
  for (const key of run.maze.keys) {
    if (key.taken) continue;
    const cx = ox + (key.x + 0.5) * cs, cy = oy + (key.y + 0.5) * cs + bob;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 0.85);
    glow.addColorStop(0, 'rgba(242,193,78,0.55)');
    glow.addColorStop(1, 'rgba(242,193,78,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cs, cy - cs, cs * 2, cs * 2);
    drawKeyIcon(ctx, cx, cy, cs * 0.72);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const item of run.maze.pickups) {
    if (item.taken) continue;
    const cx = ox + (item.x + 0.5) * cs, cy = oy + (item.y + 0.5) * cs + bob;
    if (item.kind === 'oil') {
      ctx.fillStyle = '#ff9d45';
      rr(ctx, cx - cs * 0.16, cy - cs * 0.24, cs * 0.32, cs * 0.48, cs * 0.1); ctx.fill();
      ctx.fillStyle = '#ffe3ae';
      ctx.beginPath(); ctx.arc(cx, cy - cs * 0.34, cs * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5c2e08';
      ctx.font = '900 ' + Math.max(9, cs * 0.26) + 'px system-ui, sans-serif';
      ctx.fillText('+12s', cx, cy + cs * 0.42);
    } else {
      ctx.strokeStyle = COLORS.chalk;
      ctx.lineWidth = Math.max(2, cs * 0.09);
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * cs * 0.16 - cs * 0.1, cy + cs * 0.26);
        ctx.lineTo(cx + i * cs * 0.16 + cs * 0.1, cy - cs * 0.26);
        ctx.stroke();
      }
    }
  }
}

function drawGates(ctx, run, ox, oy, cs) {
  for (const gate of run.maze.gates) {
    const mx = ox + (gate.ax + gate.bx + 1) / 2 * cs;
    const my = oy + (gate.ay + gate.by + 1) / 2 * cs;
    const vertical = gate.ax !== gate.bx;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    if (gate.open) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = COLORS.brassDark;
      ctx.fillRect(-cs * 0.08, -cs * 0.52, cs * 0.16, cs * 0.3);
      ctx.fillRect(-cs * 0.08, cs * 0.22, cs * 0.16, cs * 0.3);
    } else {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, cs * 0.9);
      glow.addColorStop(0, 'rgba(242,193,78,0.4)');
      glow.addColorStop(1, 'rgba(242,193,78,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-cs, -cs, cs * 2, cs * 2);
      ctx.fillStyle = COLORS.brass;
      ctx.fillRect(-cs * 0.17, -cs * 0.55, cs * 0.34, cs * 1.1);
      ctx.fillStyle = COLORS.brassDark;
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(-cs * 0.17, i * cs * 0.21 - cs * 0.035, cs * 0.34, cs * 0.07);
      }
      ctx.strokeStyle = '#ffe3ae';
      ctx.lineWidth = Math.max(2, cs * 0.045);
      ctx.strokeRect(-cs * 0.17, -cs * 0.55, cs * 0.34, cs * 1.1);
      ctx.fillStyle = '#2a1a05';
      ctx.beginPath(); ctx.arc(0, -cs * 0.05, cs * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-cs * 0.035, -cs * 0.05, cs * 0.07, cs * 0.2);
    }
    ctx.restore();
  }
}

function drawExit(ctx, run, ox, oy, cs, withLabel) {
  const e = run.maze.exit;
  const cx = ox + (e.x + 0.5) * cs, cy = oy + (e.y + 0.5) * cs;
  const pulse = 0.75 + 0.25 * Math.sin(run.time * 4);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 1.9);
  glow.addColorStop(0, 'rgba(93,242,166,' + 0.65 * pulse + ')');
  glow.addColorStop(1, 'rgba(93,242,166,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cs * 2, cy - cs * 2, cs * 4, cs * 4);
  // Arched doorway.
  ctx.fillStyle = COLORS.exitDark;
  ctx.beginPath();
  ctx.moveTo(cx - cs * 0.34, cy + cs * 0.42);
  ctx.lineTo(cx - cs * 0.34, cy - cs * 0.05);
  ctx.arc(cx, cy - cs * 0.05, cs * 0.34, Math.PI, 0);
  ctx.lineTo(cx + cs * 0.34, cy + cs * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.moveTo(cx - cs * 0.24, cy + cs * 0.42);
  ctx.lineTo(cx - cs * 0.24, cy - cs * 0.02);
  ctx.arc(cx, cy - cs * 0.02, cs * 0.24, Math.PI, 0);
  ctx.lineTo(cx + cs * 0.24, cy + cs * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#eafff3';
  ctx.beginPath();
  ctx.moveTo(cx - cs * 0.12, cy + cs * 0.42);
  ctx.lineTo(cx - cs * 0.12, cy + cs * 0.02);
  ctx.arc(cx, cy + cs * 0.02, cs * 0.12, Math.PI, 0);
  ctx.lineTo(cx + cs * 0.12, cy + cs * 0.42);
  ctx.closePath(); ctx.fill();
  if (withLabel) {
    ctx.font = '900 ' + Math.max(15, cs * 0.52) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = 'EXIT ▸';
    const w = ctx.measureText(label).width + 18;
    const lx = Math.min(cx, BOARD.x + BOARD.w - w / 2 - 6);
    ctx.fillStyle = 'rgba(6,40,26,0.92)';
    rr(ctx, lx - w / 2, cy + cs * 0.52, w, Math.max(24, cs * 0.72), 8); ctx.fill();
    ctx.strokeStyle = COLORS.exit;
    ctx.lineWidth = 2;
    rr(ctx, lx - w / 2, cy + cs * 0.52, w, Math.max(24, cs * 0.72), 8); ctx.stroke();
    ctx.fillStyle = COLORS.exit;
    ctx.fillText(label, lx, cy + cs * 0.52 + Math.max(24, cs * 0.72) / 2 + 1);
  }
}

function drawPlayer(ctx, run, ox, oy, cs) {
  const p = run.player;
  const cx = ox + (p.px + 0.5) * cs;
  const cy = oy + (p.py + 0.5) * cs + Math.sin(run.time * 6) * cs * 0.02;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 2.1);
  glow.addColorStop(0, 'rgba(255,190,92,0.75)');
  glow.addColorStop(0.45, 'rgba(255,160,70,0.28)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cs * 2.2, cy - cs * 2.2, cs * 4.4, cs * 4.4);
  // Cloak, outlined so the keeper reads at a glance in the fog.
  ctx.fillStyle = '#3f6fb4';
  ctx.strokeStyle = '#d9ecff';
  ctx.lineWidth = Math.max(2, cs * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx, cy - cs * 0.42);
  ctx.quadraticCurveTo(cx + cs * 0.4, cy - cs * 0.1, cx + cs * 0.34, cy + cs * 0.42);
  ctx.quadraticCurveTo(cx, cy + cs * 0.52, cx - cs * 0.34, cy + cs * 0.42);
  ctx.quadraticCurveTo(cx - cs * 0.4, cy - cs * 0.1, cx, cy - cs * 0.42);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5b8cc4';
  ctx.beginPath();
  ctx.arc(cx, cy - cs * 0.2, cs * 0.27, Math.PI, 0);
  ctx.lineTo(cx + cs * 0.27, cy + cs * 0.05);
  ctx.lineTo(cx - cs * 0.27, cy + cs * 0.05);
  ctx.closePath(); ctx.fill();
  // Face in shadow, two eyes catching the light.
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - cs * 0.14, cs * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1233';
  ctx.beginPath();
  ctx.arc(cx - cs * 0.06 + p.facing * cs * 0.03, cy - cs * 0.16, cs * 0.028, 0, Math.PI * 2);
  ctx.arc(cx + cs * 0.06 + p.facing * cs * 0.03, cy - cs * 0.16, cs * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself, swung out to one side.
  const lx = cx + p.facing * cs * 0.42;
  const ly = cy + cs * 0.14 + Math.sin(run.time * 5) * cs * 0.04;
  ctx.strokeStyle = '#2a1a05';
  ctx.lineWidth = Math.max(2, cs * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + p.facing * cs * 0.2, cy + cs * 0.02);
  ctx.lineTo(lx, ly - cs * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  rr(ctx, lx - cs * 0.13, ly - cs * 0.2, cs * 0.26, cs * 0.36, cs * 0.05); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  rr(ctx, lx - cs * 0.09, ly - cs * 0.14, cs * 0.18, cs * 0.24, cs * 0.04); ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(lx, ly - cs * 0.02, cs * 0.055, 0, Math.PI * 2); ctx.fill();
}

function drawFog(ctx, run, ox, oy, cs) {
  const p = run.player;
  const cx = ox + (p.px + 0.5) * cs, cy = oy + (p.py + 0.5) * cs;
  const inner = cs * RULES.lanternCells * 0.55;
  const outer = cs * RULES.lanternCells * 1.55;
  const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  g.addColorStop(0, 'rgba(6,3,14,0)');
  g.addColorStop(0.62, 'rgba(6,3,14,0.18)');
  g.addColorStop(1, 'rgba(6,3,14,0.44)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.restore();
}

function drawMinimap(ctx, run) {
  const { cols, rows, cells } = run.maze;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, 300, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, 300, 14); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP FILLS AS YOU GO', PANEL.x + 16, PANEL.y + 24);
  ctx.fillStyle = COLORS.brass;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(Math.round(exploredFraction(run) * 100) + '%', PANEL.x + PANEL.w - 16, PANEL.y + 24);

  const mw = PANEL.w - 32, mh = 238;
  const cs = Math.min(mw / cols, mh / rows);
  const ox = PANEL.x + (PANEL.w - cs * cols) / 2;
  const oy = PANEL.y + 44 + (mh - cs * rows) / 2;
  ctx.fillStyle = '#0d0918';
  ctx.fillRect(ox - 4, oy - 4, cs * cols + 8, cs * rows + 8);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!run.explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = run.visited.has(cellKey(x, y)) ? '#6d548c' : '#3c2c55';
      ctx.fillRect(ox + x * cs, oy + y * cs, cs - 0.5, cs - 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(201,168,221,0.8)';
  ctx.lineWidth = 1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!run.explored.has(cellKey(x, y))) continue;
      const c = cells[y][x];
      const px = ox + x * cs, py = oy + y * cs;
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cs, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cs); }
      if (x === cols - 1 && c.walls.e) { ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); }
      if (y === rows - 1 && c.walls.s) { ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); }
      ctx.stroke();
    }
  }
  ctx.fillStyle = COLORS.chalk;
  ctx.font = '900 ' + Math.max(8, cs * 0.8) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const k of run.chalkMarks.keys()) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillText('✕', ox + (x + 0.5) * cs, oy + (y + 0.5) * cs);
  }
  for (const key of run.maze.keys) {
    if (key.taken || !run.explored.has(cellKey(key.x, key.y))) continue;
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath();
    ctx.arc(ox + (key.x + 0.5) * cs, oy + (key.y + 0.5) * cs, Math.max(3, cs * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  const e = run.maze.exit;
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.arc(ox + (e.x + 0.5) * cs, oy + (e.y + 0.5) * cs, Math.max(4, cs * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.fillText('EXIT', ox + (e.x + 0.5) * cs - 4, oy + (e.y + 0.5) * cs - Math.max(10, cs * 0.8));
  const p = run.player;
  ctx.fillStyle = '#ffd98a';
  ctx.strokeStyle = '#7a4d08';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (p.px + 0.5) * cs, oy + (p.py + 0.5) * cs, Math.max(4, cs * 0.4), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
}

function drawPanel(ctx, run) {
  const y0 = PANEL.y + 314;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, PANEL.x, y0, PANEL.w, PANEL.h - 314, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, PANEL.x, y0, PANEL.w, PANEL.h - 314, 14); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = COLORS.text;
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText('IN YOUR POCKET', PANEL.x + 16, y0 + 24);
  drawKeyIcon(ctx, PANEL.x + 34, y0 + 58, 26);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = COLORS.brass;
  ctx.fillText('Brass keys × ' + run.keysHeld, PANEL.x + 62, y0 + 58);
  ctx.strokeStyle = COLORS.chalk;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PANEL.x + 24, y0 + 100); ctx.lineTo(PANEL.x + 44, y0 + 82);
  ctx.stroke();
  ctx.fillStyle = COLORS.chalk;
  ctx.fillText('Chalk × ' + run.chalk + '  (Space = mark)', PANEL.x + 62, y0 + 92);

  const legend = [
    ['#5df2a6', 'EXIT — reach the glowing door'],
    ['#f2c14e', 'Brass gate — needs a key, +200'],
    ['#ff9d45', 'Oil flask +12s · key +10s'],
    ['#ff6b6b', 'Dead end burns -3s of oil'],
  ];
  ctx.font = '700 16.5px system-ui, sans-serif';
  legend.forEach(([color, text], i) => {
    const ly = y0 + 124 + i * 26;
    ctx.fillStyle = color;
    rr(ctx, PANEL.x + 16, ly - 8, 16, 16, 4); ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(text, PANEL.x + 42, ly);
  });

  ctx.fillStyle = COLORS.muted;
  ctx.font = '700 15.5px system-ui, sans-serif';
  const controls = [
    'WASD / arrows — walk the corridors',
    'Click a corridor — walk there',
    'Space / Shift-click — chalk mark',
    'R retry · M mute · Enter next level',
  ];
  controls.forEach((line, i) => ctx.fillText(line, PANEL.x + 16, y0 + 228 + i * 21));
}

function drawFloaters(ctx, run, ox, oy, cs) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of run.floaters) {
    const age = run.time - f.born;
    const alpha = Math.max(0, 1 - age / 1.6);
    const cx = ox + (f.x + 0.5) * cs;
    const cy = oy + (f.y + 0.5) * cs - cs * 0.7 - age * 34;
    ctx.font = '900 ' + Math.max(16, cs * 0.55) + 'px system-ui, sans-serif';
    const w = ctx.measureText(f.text).width + 20;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,6,20,0.88)';
    rr(ctx, cx - w / 2, cy - 17, w, 34, 9); ctx.fill();
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy + 1);
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, run, ox, oy, cs) {
  for (const pt of run.particles) {
    const age = run.time - pt.born;
    ctx.globalAlpha = Math.max(0, 1 - age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(ox + (pt.x + 0.5) * cs, oy + (pt.y + 0.5) * cs, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, run) {
  if (!run.message || run.time > run.messageUntil) return;
  ctx.font = '800 20px system-ui, sans-serif';
  const w = Math.min(BOARD.w - 24, ctx.measureText(run.message).width + 36);
  const x = BOARD.x + (BOARD.w - w) / 2;
  const y = BOARD.y + BOARD.h - 52;
  ctx.fillStyle = 'rgba(10,6,20,0.9)';
  rr(ctx, x, y, w, 40, 12); ctx.fill();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 40, 12); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(run.message, BOARD.x + BOARD.w / 2, y + 21);
}

function drawOverlay(ctx, run) {
  if (run.state === 'playing') return;
  ctx.fillStyle = 'rgba(7,4,16,0.62)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  const w = 560, h = 380;
  const x = BOARD.x + (BOARD.w - w) / 2;
  const y = BOARD.y + (BOARD.h - h) / 2;
  ctx.fillStyle = 'rgba(24,16,42,0.97)';
  rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = run.state === 'dark' ? COLORS.danger : COLORS.exit;
  ctx.lineWidth = 4;
  rr(ctx, x, y, w, h, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (run.state === 'dark') {
    ctx.fillStyle = COLORS.danger;
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('THE LANTERN DIED', x + w / 2, y + 78);
    ctx.fillStyle = COLORS.text;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Level ' + run.level + ' · ' + run.steps + ' steps · score ' + run.score, x + w / 2, y + 150);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('Chalk your turns. Keys and oil buy time.', x + w / 2, y + 205);
    ctx.fillStyle = COLORS.brass;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('Press R to relight and retry', x + w / 2, y + 300);
    return;
  }

  const r = run.lastResult || { level: run.level, seconds: 0, steps: run.steps, gained: 0, score: run.score, timeLeft: 0, chalkLeft: run.chalk };
  ctx.fillStyle = COLORS.exit;
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText(run.state === 'escaped' ? 'YOU ESCAPED!' : 'LEVEL ' + r.level + ' CLEAR!', x + w / 2, y + 66);
  ctx.fillStyle = COLORS.brass;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(run.state === 'escaped'
    ? 'Five labyrinths, one lantern. The vault is yours.'
    : 'The door sighs shut behind you. Deeper still…', x + w / 2, y + 112);

  const rows = [
    ['TIME', formatClock(r.seconds) + '  (' + r.timeLeft + 's oil to spare)'],
    ['STEPS', String(r.steps)],
    ['CHALK LEFT', String(r.chalkLeft)],
    ['LEVEL BONUS', '+' + r.gained],
    ['TOTAL SCORE', String(r.score)],
  ];
  ctx.font = '800 23px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const ly = y + 162 + i * 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(label, x + 90, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === rows.length - 1 ? COLORS.brass : COLORS.text;
    ctx.fillText(value, x + w - 90, ly);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.exit;
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(run.state === 'escaped' ? 'Enter — beyond the vault, harder still' : 'Enter — next level, a bigger maze', x + w / 2, y + h - 34);
}

export function drawScene(ctx, run) {
  drawBackdrop(ctx, run);
  drawHud(ctx, run);
  const { cs, ox, oy } = boardOrigin(run);
  ctx.save();
  if (run.shake > 0) {
    ctx.translate((Math.random() - 0.5) * run.shake * 26, (Math.random() - 0.5) * run.shake * 26);
  }
  ctx.fillStyle = '#0d0918';
  rr(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  rr(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 16); ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.clip();
  drawFloor(ctx, run, ox, oy, cs);
  drawExit(ctx, run, ox, oy, cs, false);
  drawWalls(ctx, run, ox, oy, cs);
  drawFog(ctx, run, ox, oy, cs);
  // Things that glow or that you made stay readable through the fog:
  // your chalk, brass keys and gates, oil, and the exit door.
  drawChalkMarks(ctx, run, ox, oy, cs);
  drawPickups(ctx, run, ox, oy, cs);
  drawGates(ctx, run, ox, oy, cs);
  drawExit(ctx, run, ox, oy, cs, true);
  drawPlayer(ctx, run, ox, oy, cs);
  drawParticles(ctx, run, ox, oy, cs);
  drawFloaters(ctx, run, ox, oy, cs);
  ctx.restore();
  ctx.restore();
  drawMinimap(ctx, run);
  drawPanel(ctx, run);
  drawMessage(ctx, run);
  drawOverlay(ctx, run);
}
