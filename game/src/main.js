// Entry point.
// One job: size the canvas, start a run, and drive the frame loop.

import { VIEW } from './config.js';
import { createRun, startLevel, tick } from './world.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261212;
const run = createRun(seed);
const shot = params.get('shot');
if (shot) stageShot(run, shot);
else startLevel(run, 1);

const input = attachInput(canvas, run, () => {
  status.textContent = 'Level ' + run.level + ', ' + Math.ceil(run.timeLeft)
    + ' seconds of lantern oil, ' + run.steps + ' steps, score ' + run.score + '.';
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.poll(now);
  tick(run, dt);
  if (run.staged) {
    // Screenshot scenes hold their moment: timer, floaters and sparks
    // stay put so the staged frame is the frame that gets captured.
    run.timeLeft = run.stagedTimeLeft;
    run.messageUntil = run.time + 60;
    for (const f of run.floaters) f.born = run.time - 0.25;
    for (const pt of run.particles) pt.born = run.time - pt.life * 0.35;
  }
  drawScene(ctx, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
