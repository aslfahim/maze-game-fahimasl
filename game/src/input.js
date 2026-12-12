// Keyboard and mouse.
// One job: turn WASD / arrows / clicks into steps, chalk, and restarts.

import { BOARD } from './config.js';
import { tryStep, walkTo, dropChalk, nextLevel, startLevel } from './world.js';
import { setMuted, isMuted } from './audio.js';

const KEY_DIRS = {
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
};

export function cellSize(run) {
  return Math.min(BOARD.w / run.maze.cols, BOARD.h / run.maze.rows);
}

export function boardOrigin(run) {
  const cs = cellSize(run);
  return {
    cs,
    ox: BOARD.x + (BOARD.w - cs * run.maze.cols) / 2,
    oy: BOARD.y + (BOARD.h - cs * run.maze.rows) / 2,
  };
}

export function attachInput(canvas, run, onAnyGesture) {
  const held = new Set();
  let repeatAt = 0;

  function gesture() { if (onAnyGesture) onAnyGesture(); }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    gesture();
    if (KEY_DIRS[key]) {
      event.preventDefault();
      held.add(key);
      const [dx, dy] = KEY_DIRS[key];
      run.moveQueue = [];
      tryStep(run, dx, dy);
      repeatAt = performance.now() + 150;
      return;
    }
    if (key === ' ' || key === 'c') { event.preventDefault(); dropChalk(run); }
    else if (key === 'm') setMuted(!isMuted());
    else if (key === 'r') startLevel(run, run.level);
    else if (key === 'enter') {
      if (run.state === 'complete' || run.state === 'escaped') nextLevel(run);
      else if (run.state === 'dark') startLevel(run, run.level);
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.key.toLowerCase());
  });

  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    const mx = (event.clientX - rect.left) * sx;
    const my = (event.clientY - rect.top) * sy;
    if (run.state === 'complete' || run.state === 'escaped') { nextLevel(run); return; }
    if (run.state === 'dark') { startLevel(run, run.level); return; }
    const { cs, ox, oy } = boardOrigin(run);
    const cx = Math.floor((mx - ox) / cs);
    const cy = Math.floor((my - oy) / cs);
    if (cx < 0 || cy < 0 || cx >= run.maze.cols || cy >= run.maze.rows) return;
    if (event.shiftKey || (cx === run.player.x && cy === run.player.y)) {
      dropChalk(run);
      return;
    }
    walkTo(run, cx, cy);
  });

  // Held-key repeat, polled by the main loop so movement stays smooth.
  return {
    poll(nowMs) {
      if (!held.size || run.moving || run.state !== 'playing') return;
      if (nowMs < repeatAt) return;
      const key = [...held].pop();
      const [dx, dy] = KEY_DIRS[key];
      if (tryStep(run, dx, dy)) repeatAt = nowMs + 30;
      else repeatAt = nowMs + 160;
    },
  };
}
