// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  maxHp: 72,
  startGold: 45,
  baseEnergy: 3,
  handSize: 5,
};

export const MAP = {
  rows: 10,          // rows of nodes before the boss row
  nodesPerRow: 3,    // nodes in each row
  bossRow: 10,       // the boss sits alone on this row
};

export const PALETTE = {
  backdrop: '#0d0a08',
  backdropTop: '#1a120c',
  panel: '#221a13',
  panelEdge: '#4a3520',
  panelLight: '#2e241a',
  text: '#f3e9d7',
  muted: '#b09a7a',
  dim: '#7d6b52',
  gold: '#f2c94c',
  ember: '#ff7a2f',
  emberDeep: '#c33d12',
  blood: '#e5534b',
  hpGreen: '#7ec850',
  blockBlue: '#6db3e8',
  energy: '#4fc3f7',
  cardFace: '#f7ead0',
  cardFaceDark: '#e8d5ae',
  cardEdge: '#6b4f2a',
  cardCost: '#2f6db3',
  enemyHp: '#d94f3d',
  intentAttack: '#ff6b5e',
  intentBlock: '#6db3e8',
  intentBuff: '#b98cff',
  intentDebuff: '#8dff9e',
  mapNode: '#8a6d3f',
  mapNodeDone: '#5c7a45',
  mapNodeNext: '#f2c94c',
  bossNode: '#c33d12',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';

/** Best-run record kept between visits (this browser only). */
export const BEST_KEY = 'emberdeep-delve.best';
