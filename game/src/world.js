// Game state and rules.
// One job: own the run — player, lantern timer, steps, score, keys,
// gates, chalk marks, explored map — and advance it one tick at a time.

import { levelSpec, RULES } from './config.js';
import { buildLevel, cellKey, edgeKey, findPath, DIRS } from './random.js';
import { sfx } from './audio.js';

export function createRun(seed) {
  return {
    seed: seed || 1,
    level: 1,
    score: 0,
    totalSteps: 0,
    state: 'playing', // playing | complete | escaped | dark
    message: '',
    messageUntil: 0,
    floaters: [],
    particles: [],
    shake: 0,
    time: 0,
    lastResult: null,
  };
}

export function startLevel(run, level) {
  const spec = levelSpec(level);
  const built = buildLevel(spec, run.seed * 7919 + level * 104729);
  run.level = level;
  run.spec = spec;
  run.maze = built;
  run.player = { x: built.start.x, y: built.start.y, px: built.start.x, py: built.start.y, facing: 1 };
  run.moveQueue = [];
  run.moving = null;
  run.steps = 0;
  run.levelTime = 0;
  run.timeLeft = spec.seconds;
  run.keysHeld = 0;
  run.chalk = spec.chalk;
  run.chalkMarks = new Map();
  run.explored = new Set();
  run.visited = new Set();
  run.state = 'playing';
  run.floaters = [];
  revealAround(run, run.player.x, run.player.y, 3);
  run.visited.add(cellKey(run.player.x, run.player.y));
  say(run, 'Level ' + level + ' — ' + spec.name + '. Find the glowing EXIT.');
  return run;
}

export function say(run, text, seconds) {
  run.message = text;
  run.messageUntil = run.time + (seconds || 3.4);
}

export function floater(run, x, y, text, color) {
  run.floaters.push({ x, y, text, color: color || '#f7ead2', born: run.time });
}

export function burst(run, x, y, color, count) {
  for (let i = 0; i < (count || 18); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * 2.4;
    run.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.7,
      life: 0.7 + Math.random() * 0.8, born: run.time, color,
      size: 2 + Math.random() * 4,
    });
  }
}

function revealAround(run, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) run.explored.add(cellKey(x, y));
    }
  }
}

export function gateOnEdge(run, ax, ay, bx, by) {
  const edge = edgeKey(ax, ay, bx, by);
  return run.maze.gates.find((g) => g.edge === edge) || null;
}

function blockedEdges(run, withKeys) {
  const blocked = new Set();
  for (const g of run.maze.gates) {
    if (g.open) continue;
    if (withKeys && run.keysHeld > 0) continue;
    blocked.add(g.edge);
  }
  return blocked;
}

// Try to step one cell. Returns true when the step was accepted.
export function tryStep(run, dx, dy) {
  if (run.state !== 'playing' || run.moving) return false;
  const p = run.player;
  const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
  if (!dir) return false;
  if (dx !== 0) p.facing = dx;
  const nx = p.x + dx, ny = p.y + dy;
  if (run.maze.cells[p.y][p.x].walls[dir.wall]) {
    sfx.bump();
    run.shake = Math.max(run.shake, 0.12);
    return false;
  }
  const gate = gateOnEdge(run, p.x, p.y, nx, ny);
  if (gate && !gate.open) {
    if (run.keysHeld <= 0) {
      sfx.locked();
      say(run, 'A brass gate. It needs a brass key — search the dead ends.');
      floater(run, nx, ny, 'LOCKED', '#ff6b6b');
      run.shake = Math.max(run.shake, 0.18);
      return false;
    }
    run.keysHeld -= 1;
    gate.open = true;
    run.score += RULES.scoreGate;
    sfx.gate();
    burst(run, (p.x + nx) / 2, (p.y + ny) / 2, '#f2c14e', 26);
    floater(run, nx, ny, 'GATE OPEN +' + RULES.scoreGate, '#f2c14e');
    say(run, 'The brass gate swings open.');
  }
  run.moving = { fromX: p.x, fromY: p.y, toX: nx, toY: ny, t: 0 };
  return true;
}

// Click-to-walk: pathfind through corridors (spending a key on a gate
// only when the route truly needs one), then queue the steps.
export function walkTo(run, tx, ty) {
  if (run.state !== 'playing') return false;
  const start = { x: run.player.x, y: run.player.y };
  let path = findPath(run.maze.cells, start, { x: tx, y: ty }, blockedEdges(run, false));
  if (!path) path = findPath(run.maze.cells, start, { x: tx, y: ty }, blockedEdges(run, true));
  if (!path || path.length < 2) return false;
  run.moveQueue = path.slice(1);
  return true;
}

export function dropChalk(run) {
  if (run.state !== 'playing') return false;
  const k = cellKey(run.player.x, run.player.y);
  if (run.chalkMarks.has(k)) {
    run.chalkMarks.delete(k);
    say(run, 'Chalk mark rubbed out.');
    return true;
  }
  if (run.chalk <= 0) {
    say(run, 'No chalk left. Bundles hide in dead ends.');
    sfx.locked();
    return false;
  }
  run.chalk -= 1;
  run.chalkMarks.set(k, run.chalkMarks.size + 1);
  sfx.chalk();
  burst(run, run.player.x, run.player.y, '#f4ecd8', 8);
  floater(run, run.player.x, run.player.y, 'CHALK ' + run.chalk + ' left', '#f4ecd8');
  return true;
}

function arrive(run, x, y) {
  const p = run.player;
  p.x = x; p.y = y; p.px = x; p.py = y;
  run.steps += 1;
  run.totalSteps += 1;
  sfx.step();
  revealAround(run, x, y, 3);
  const firstVisit = !run.visited.has(cellKey(x, y));
  run.visited.add(cellKey(x, y));

  for (const key of run.maze.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld += 1;
      run.timeLeft += RULES.keyTimeBonus;
      run.score += RULES.scoreKey;
      sfx.key();
      burst(run, x, y, '#f2c14e', 24);
      floater(run, x, y, 'BRASS KEY +' + RULES.keyTimeBonus + 's', '#f2c14e');
      say(run, 'Brass key! +' + RULES.keyTimeBonus + 's of lantern oil. A gate will open.');
    }
  }
  for (const item of run.maze.pickups) {
    if (item.taken || item.x !== x || item.y !== y) continue;
    item.taken = true;
    if (item.kind === 'oil') {
      run.timeLeft += RULES.oilTimeBonus;
      run.score += RULES.scoreOil;
      sfx.oil();
      burst(run, x, y, '#ffb35c', 18);
      floater(run, x, y, 'OIL +' + RULES.oilTimeBonus + 's', '#ffb35c');
    } else {
      run.chalk += RULES.chalkBundle;
      run.score += RULES.scoreChalk;
      sfx.chalk();
      floater(run, x, y, '+' + RULES.chalkBundle + ' CHALK', '#f4ecd8');
    }
  }

  // A fresh dead end burns lantern oil: wrong turns cost time.
  const open = DIRS.filter((d) => !run.maze.cells[y][x].walls[d.wall]).length;
  const isExit = x === run.maze.exit.x && y === run.maze.exit.y;
  if (firstVisit && open === 1 && !isExit && !(x === run.maze.start.x && y === run.maze.start.y)) {
    run.timeLeft = Math.max(0, run.timeLeft - RULES.deadEndPenalty);
    sfx.deadEnd();
    floater(run, x, y, 'DEAD END -' + RULES.deadEndPenalty + 's', '#ff6b6b');
    say(run, 'Dead end — the lantern sputters. -' + RULES.deadEndPenalty + 's. Chalk your turns!');
  }

  if (isExit) finishLevel(run);
}

function finishLevel(run) {
  const timeBonus = Math.round(run.timeLeft) * 10;
  const stepBonus = Math.max(0, 400 - run.steps * 2);
  const gained = RULES.scoreExitBase + timeBonus + stepBonus;
  run.score += gained;
  run.lastResult = {
    level: run.level,
    seconds: Math.round(run.levelTime),
    timeLeft: Math.round(run.timeLeft),
    steps: run.steps,
    gained,
    score: run.score,
    chalkLeft: run.chalk,
  };
  run.state = run.level >= 5 ? 'escaped' : 'complete';
  run.moveQueue = [];
  sfx.win();
  burst(run, run.maze.exit.x, run.maze.exit.y, '#5df2a6', 60);
  burst(run, run.player.x, run.player.y, '#f2c14e', 40);
}

export function nextLevel(run) {
  startLevel(run, run.level + 1);
}

export function tick(run, dt) {
  run.time += dt;
  run.floaters = run.floaters.filter((f) => run.time - f.born < 1.6);
  run.particles = run.particles.filter((pt) => run.time - pt.born < pt.life);
  for (const pt of run.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 2.2 * dt;
  }
  run.shake = Math.max(0, run.shake - dt);

  if (run.state === 'playing') {
    run.levelTime += dt;
    const before = Math.ceil(run.timeLeft);
    run.timeLeft -= dt;
    if (run.timeLeft <= 10 && Math.ceil(run.timeLeft) !== before && run.timeLeft > 0) sfx.tick();
    if (run.timeLeft <= 0) {
      run.timeLeft = 0;
      run.state = 'dark';
      run.moveQueue = [];
      sfx.lose();
      say(run, 'The lantern went out. Press R to relight and retry the level.', 6);
    }
  }

  if (run.moving) {
    const m = run.moving;
    m.t += dt * 1000 / RULES.stepMs;
    const t = Math.min(1, m.t);
    const ease = t * t * (3 - 2 * t);
    run.player.px = m.fromX + (m.toX - m.fromX) * ease;
    run.player.py = m.fromY + (m.toY - m.fromY) * ease;
    if (t >= 1) {
      run.moving = null;
      arrive(run, m.toX, m.toY);
    }
  } else if (run.state === 'playing' && run.moveQueue.length) {
    const next = run.moveQueue.shift();
    if (!tryStep(run, next.x - run.player.x, next.y - run.player.y)) {
      run.moveQueue = [];
    }
  }
}

export function exploredFraction(run) {
  return run.explored.size / (run.maze.cols * run.maze.rows);
}
