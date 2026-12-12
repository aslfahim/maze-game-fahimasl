// Seeded randomness and maze carving.
// One job: turn a seed + level spec into a solvable maze with a true
// route, brass gates standing on that route, and a key for each gate
// hidden somewhere reachable before the gate blocks you.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974711) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function cellKey(x, y) { return x + ',' + y; }
export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by)
    ? ax + ',' + ay + '|' + bx + ',' + by
    : bx + ',' + by + '|' + ax + ',' + ay;
}

// Recursive-backtracker maze. Every cell keeps its four walls; carving
// knocks a wall down on both sides. A few extra loops are opened so a
// wrong turn is a choice, not always a trap.
export function carveMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, nx: cur.x + d.dx, ny: cur.y + d.dy }))
      .filter((o) => o.nx >= 0 && o.ny >= 0 && o.nx < cols && o.ny < rows && !cells[o.ny][o.nx].seen);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rng() * options.length)];
    cur.walls[pick.d.wall] = false;
    cells[pick.ny][pick.nx].walls[pick.d.opp] = false;
    cells[pick.ny][pick.nx].seen = true;
    stack.push(cells[pick.ny][pick.nx]);
  }
  // Knock out a handful of extra walls to make loops worth exploring.
  const loops = Math.floor(cols * rows / 28);
  for (let i = 0; i < loops; i++) {
    const x = Math.floor(rng() * cols);
    const y = Math.floor(rng() * rows);
    const d = DIRS[Math.floor(rng() * 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    cells[y][x].walls[d.wall] = false;
    cells[ny][nx].walls[d.opp] = false;
  }
  for (const row of cells) for (const c of row) delete c.seen;
  return cells;
}

export function openNeighbours(cells, x, y, blockedEdges) {
  const out = [];
  const cell = cells[y][x];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, nx, ny))) continue;
    out.push({ x: nx, y: ny });
  }
  return out;
}

// Breadth-first route from start to goal, honouring blocked gate edges.
export function findPath(cells, start, goal, blockedEdges) {
  const prev = new Map();
  const queue = [start];
  prev.set(cellKey(start.x, start.y), null);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const n of openNeighbours(cells, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      queue.push(n);
    }
  }
  if (!prev.has(cellKey(goal.x, goal.y))) return null;
  const path = [];
  let cur = goal;
  while (cur) { path.push(cur); cur = prev.get(cellKey(cur.x, cur.y)); }
  return path.reverse();
}

export function reachable(cells, start, blockedEdges) {
  const seen = new Set([cellKey(start.x, start.y)]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of openNeighbours(cells, cur.x, cur.y, blockedEdges)) {
      const k = cellKey(n.x, n.y);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return seen;
}

export function deadEnds(cells) {
  const out = [];
  for (const row of cells) {
    for (const c of row) {
      const open = DIRS.filter((d) => !c.walls[d.wall]).length;
      if (open === 1) out.push(c);
    }
  }
  return out;
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build a full level: maze, start, exit, gates on the true route, one
// key per gate placed in the region you can reach before that gate,
// plus oil flasks and chalk bundles tucked into dead ends.
export function buildLevel(spec, seed) {
  const rng = makeRng(seed);
  const cells = carveMaze(spec.cols, spec.rows, rng);
  const start = { x: 0, y: spec.rows - 1 };
  const exit = { x: spec.cols - 1, y: 0 };
  const route = findPath(cells, start, exit, null);

  const gates = [];
  const blocked = new Set();
  for (let i = 0; i < spec.gates; i++) {
    const at = Math.floor(route.length * (i + 1) / (spec.gates + 1));
    const a = route[Math.max(1, at - 1)];
    const b = route[Math.max(2, at)];
    const edge = edgeKey(a.x, a.y, b.x, b.y);
    if (blocked.has(edge)) continue;
    blocked.add(edge);
    gates.push({ id: gates.length, ax: a.x, ay: a.y, bx: b.x, by: b.y, edge, open: false });
  }

  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const ends = shuffled(deadEnds(cells), rng);
  const keys = [];
  const stillBlocked = new Set(gates.map((g) => g.edge));
  for (const gate of gates) {
    // Key must be findable while this gate (and later ones) stay shut,
    // but earlier gates may already be open.
    const region = reachable(cells, start, stillBlocked);
    let spot = ends.find((c) => region.has(cellKey(c.x, c.y)) && !taken.has(cellKey(c.x, c.y)));
    if (!spot) {
      const any = [...region]
        .map((k) => k.split(',').map(Number))
        .filter(([x, y]) => !taken.has(cellKey(x, y)));
      if (any.length) {
        const [x, y] = any[Math.floor(rng() * any.length)];
        spot = { x, y };
      }
    }
    if (spot) {
      taken.add(cellKey(spot.x, spot.y));
      keys.push({ x: spot.x, y: spot.y, gateId: gate.id, taken: false });
    }
    stillBlocked.delete(gate.edge);
  }

  const pickups = [];
  const freeEnds = ends.filter((c) => !taken.has(cellKey(c.x, c.y)));
  for (let i = 0; i < spec.oil && i < freeEnds.length; i++) {
    const c = freeEnds[i];
    taken.add(cellKey(c.x, c.y));
    pickups.push({ x: c.x, y: c.y, kind: 'oil', taken: false });
  }
  for (let i = 0; i < 2; i++) {
    const c = freeEnds[spec.oil + i];
    if (!c) break;
    taken.add(cellKey(c.x, c.y));
    pickups.push({ x: c.x, y: c.y, kind: 'chalk', taken: false });
  }
  return { cells, cols: spec.cols, rows: spec.rows, start, exit, route, gates, keys, pickups };
}
