// LANTERN LABYRINTH — tuning constants and the level ladder.
// One job: every number the rest of the game reads lives here.

export const VIEW = { width: 1280, height: 720 };
export const HUD_H = 66;
export const BOARD = { x: 24, y: 84, w: 884, h: 612 };
export const PANEL = { x: 928, y: 84, w: 328, h: 612 };

export const COLORS = {
  ink: '#0d0a14',
  deep: '#171126',
  floorA: '#2b2138',
  floorB: '#241b31',
  floorLit: '#4a3752',
  wall: '#8a6f9e',
  wallDark: '#4c3862',
  wallTop: '#c9a8dd',
  chalk: '#f4ecd8',
  brass: '#f2c14e',
  brassDark: '#a97a1f',
  exit: '#5df2a6',
  exitDark: '#0d5c3a',
  danger: '#ff6b6b',
  text: '#f7ead2',
  muted: '#b9a8cc',
  panel: '#1d1530',
  panelEdge: '#4c3862',
};

// Each level is bigger, has more locked brass gates on the true route,
// more dead ends to waste your lantern oil in, and less time per cell.
export const LEVELS = [
  { cols: 15, rows: 11, gates: 1, seconds: 95,  chalk: 6,  oil: 2, name: 'The Cellar Door' },
  { cols: 19, rows: 13, gates: 2, seconds: 115, chalk: 7,  oil: 2, name: 'Moth Corridors' },
  { cols: 23, rows: 15, gates: 2, seconds: 135, chalk: 8,  oil: 3, name: 'The Drowned Stair' },
  { cols: 27, rows: 17, gates: 3, seconds: 155, chalk: 9,  oil: 3, name: 'Widow’s Gallery' },
  { cols: 31, rows: 19, gates: 3, seconds: 180, chalk: 10, oil: 4, name: 'The Lantern Vault' },
];

export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  const last = LEVELS[LEVELS.length - 1];
  return {
    cols: last.cols + extra * 2,
    rows: last.rows + extra,
    gates: Math.min(5, last.gates + Math.floor(extra / 2)),
    seconds: last.seconds + extra * 12,
    chalk: last.chalk + extra,
    oil: last.oil,
    name: 'Beyond the Vault ' + extra,
  };
}

export const RULES = {
  deadEndPenalty: 3,      // seconds of lantern oil a dead end burns
  keyTimeBonus: 10,       // seconds a brass key adds when picked up
  oilTimeBonus: 12,       // seconds an oil flask adds
  chalkBundle: 3,         // chalk sticks in a found bundle
  stepMs: 112,            // time to cross one cell — snappy, never floaty
  lanternCells: 4.6,      // fog-of-war radius, in cells
  scoreKey: 150,
  scoreOil: 60,
  scoreChalk: 25,
  scoreGate: 200,
  scoreExitBase: 500,
};
