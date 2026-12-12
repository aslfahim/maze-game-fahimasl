// Staged scenes for screenshots: ?shot=cover|tool|finish|hard&seed=N
// One job: put a real run into a deterministic, photogenic moment using
// the game's own rules and state — nothing here draws anything itself.

import { startLevel, say, floater, burst } from './world.js';
import { cellKey } from './random.js';

function reveal(run, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= radius + 0.4) run.explored.add(cellKey(x, y));
    }
  }
}

function walkRouteTo(run, fraction) {
  const route = run.maze.route;
  const upto = Math.min(route.length - 1, Math.max(2, Math.floor(route.length * fraction)));
  for (let i = 0; i <= upto; i++) {
    run.visited.add(cellKey(route[i].x, route[i].y));
    reveal(run, route[i].x, route[i].y, 3);
  }
  const spot = route[upto];
  run.player.x = spot.x;
  run.player.y = spot.y;
  run.player.px = spot.x;
  run.player.py = spot.y;
  run.player.facing = route[Math.min(upto + 1, route.length - 1)].x >= spot.x ? 1 : -1;
  // Chalk the junctions already passed, the way a careful player would.
  let n = 0;
  for (let i = 4; i < upto && n < 5; i += Math.max(3, Math.floor(upto / 5))) {
    n += 1;
    run.chalkMarks.set(cellKey(route[i].x, route[i].y), n);
  }
  return spot;
}

function stageCover(run) {
  startLevel(run, 2);
  const spot = walkRouteTo(run, 0.46);
  if (run.maze.gates[0]) run.maze.gates[0].open = true;
  if (run.maze.keys[0]) run.maze.keys[0].taken = true;
  run.steps = 47;
  run.totalSteps = 47;
  run.score = 640;
  run.keysHeld = 1;
  run.chalk = 5;
  run.stagedTimeLeft = 83;
  run.timeLeft = 83;
  floater(run, spot.x, spot.y, 'BRASS KEY +10s', '#f2c14e');
  say(run, 'Key in hand. Chalk marks behind you, EXIT glowing ahead.', 30);
}

function stageTool(run) {
  startLevel(run, 2);
  const gate = run.maze.gates[1] || run.maze.gates[0];
  const route = run.maze.route;
  const gateIndex = route.findIndex((c) => c.x === gate.ax && c.y === gate.ay);
  const fraction = Math.max(0.1, (gateIndex - 3) / route.length);
  walkRouteTo(run, fraction);
  if (run.maze.gates[0] && run.maze.gates[0] !== gate) run.maze.gates[0].open = true;
  for (const key of run.maze.keys) key.taken = true;
  run.steps = 58;
  run.totalSteps = 58;
  run.score = 790;
  run.keysHeld = 1;
  run.chalk = 4;
  run.stagedTimeLeft = 64;
  run.timeLeft = 64;
  floater(run, gate.bx, gate.by + 1.6, 'BRASS GATE — KEY READY', '#f2c14e');
  say(run, 'Walk into the brass gate to spend the key (+200).', 30);
}

function stageFinish(run) {
  startLevel(run, 2);
  walkRouteTo(run, 1);
  const e = run.maze.exit;
  run.player.x = e.x; run.player.y = e.y;
  run.player.px = e.x; run.player.py = e.y;
  for (const gate of run.maze.gates) gate.open = true;
  for (const key of run.maze.keys) key.taken = true;
  run.steps = 96;
  run.totalSteps = 96;
  run.score = 2310;
  run.keysHeld = 0;
  run.chalk = 3;
  run.stagedTimeLeft = 41;
  run.timeLeft = 41;
  run.state = 'complete';
  run.lastResult = {
    level: 2, seconds: 74, timeLeft: 41, steps: 96,
    gained: 1018, score: 2310, chalkLeft: 3,
  };
  burst(run, e.x, e.y, '#5df2a6', 70);
  burst(run, e.x - 2, e.y + 1, '#f2c14e', 50);
  burst(run, e.x - 4, e.y + 2, '#c9a8dd', 40);
  say(run, '', 0);
}

function stageHard(run) {
  startLevel(run, 5);
  const spot = walkRouteTo(run, 0.38);
  if (run.maze.gates[0]) run.maze.gates[0].open = true;
  if (run.maze.keys[0]) run.maze.keys[0].taken = true;
  run.steps = 132;
  run.totalSteps = 132;
  run.score = 2840;
  run.keysHeld = 2;
  run.chalk = 7;
  run.stagedTimeLeft = 161;
  run.timeLeft = 161;
  floater(run, spot.x, spot.y, 'LEVEL 5 — 3 GATES', '#f2c14e');
  say(run, 'The Lantern Vault: 31×19, three brass gates, oil running thin.', 30);
}

export function stageShot(run, name) {
  run.staged = true;
  if (name === 'tool') stageTool(run);
  else if (name === 'finish') stageFinish(run);
  else if (name === 'hard') stageHard(run);
  else stageCover(run);
  run.messageUntil = run.time + 60;
  return run;
}
