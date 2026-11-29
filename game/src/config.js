// Duel Fighters: Night Market Clash — shared constants.
// One screen, two fighters, best of three rounds, 60 seconds a round.
// Everything here is a plain number so the rest of the game can stay
// readable: canvas size, timing, fighter stats, move data.

export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 596;
export const ARENA = { left: 90, right: 1190 };
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 980;

// A move is described by the frames it spends winding up (startup), the
// frames it can connect (active), the frames it is stuck afterwards
// (recovery), how far its fist or foot reaches, and how much it hurts.
// Times are seconds; the loop runs at a fixed 60 Hz step.
export const MOVES = {
  light: { startup: 0.07, active: 0.06, recovery: 0.14, range: 92, damage: 6, hitstop: 0.05, push: 130, meter: 8 },
  heavy: { startup: 0.18, active: 0.08, recovery: 0.30, range: 118, damage: 13, hitstop: 0.10, push: 320, meter: 14 },
  special: { startup: 0.22, active: 0.05, recovery: 0.34, range: 0, damage: 0, hitstop: 0.06, push: 0, meter: 0, cost: 50 },
};

export const PROJECTILE = { speed: 640, damage: 12, radius: 20, life: 1.6 };

// Two original fighters. Ember is a crimson flame brawler: quick fists,
// short reach. Frost is an ice-blue staff monk: slower, longer sweeps.
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Flame Brawler',
    body: '#e8442e',
    dark: '#8f1d10',
    accent: '#ffb347',
    glow: '#ff6a3d',
    cloth: '#3a1c14',
    speed: 330,
    jump: 1000,
    light: { ...MOVES.light, range: 88, damage: 6 },
    heavy: { ...MOVES.heavy, range: 112, damage: 12 },
    special: { ...MOVES.special },
    projectile: { color: '#ff7a2e', core: '#ffd23d', name: 'Fireball' },
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'Staff Monk',
    body: '#4fb3e8',
    dark: '#1d4e73',
    accent: '#bfe9ff',
    glow: '#7fd4ff',
    cloth: '#16283a',
    speed: 285,
    jump: 940,
    light: { ...MOVES.light, range: 108, damage: 5, startup: 0.09, recovery: 0.17 },
    heavy: { ...MOVES.heavy, range: 148, damage: 14, startup: 0.22, recovery: 0.36 },
    special: { ...MOVES.special },
    projectile: { color: '#7fd4ff', core: '#eaf7ff', name: 'Ice Shard' },
  },
};

export const COLORS = {
  skyTop: '#1b1030',
  skyMid: '#3a1c46',
  skyLow: '#7a3040',
  ground: '#241a20',
  groundTop: '#4a2f33',
  hudBg: 'rgba(10, 6, 16, 0.72)',
  hudFrame: '#f5d76e',
  hpFull: '#ffd23d',
  hpLow: '#ff5a3c',
  meter: '#58c8ff',
  banner: '#ffd23d',
};
