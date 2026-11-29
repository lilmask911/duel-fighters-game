// Fighters: their bodies, their state machines, and how they move.
// A fighter is a plain object; every frame updateFighter() advances it by
// one fixed step from the player's input and the opponent's position.
// Attacks are described in config.js; here they become a timed state with
// a startup, an active window and a recovery.

import { ARENA, GROUND_Y, GRAVITY, MOVES } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  LIGHT: 'light',
  HEAVY: 'heavy',
  SPECIAL: 'special',
  HIT: 'hit',
  KO: 'ko',
  WIN: 'win',
};

export function createFighter(def, side) {
  const startX = side === 0 ? 380 : 900;
  return {
    def,
    side,
    x: startX,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: 100,
    meter: 0,
    state: STATE.IDLE,
    stateTime: 0,
    attack: null,
    attackHasHit: false,
    onGround: true,
    blocking: false,
    walkPhase: 0,
    wins: 0,
    width: 70,
    height: 144,
  };
}

export function resetFighter(f, side) {
  const fresh = createFighter(f.def, side);
  fresh.wins = f.wins;
  Object.assign(f, fresh);
}

function startAttack(f, kind) {
  const move = f.def[kind];
  f.state = STATE[kind.toUpperCase()];
  f.stateTime = 0;
  f.attack = { kind, move, hit: false };
  f.vx = 0;
}

export function isAttacking(f) {
  return f.state === STATE.LIGHT || f.state === STATE.HEAVY || f.state === STATE.SPECIAL;
}

export function isBusy(f) {
  return isAttacking(f) || f.state === STATE.HIT || f.state === STATE.KO;
}

// Is the attack in its active window right now?
export function attackIsActive(f) {
  if (!f.attack) return false;
  const t = f.stateTime;
  return t >= f.attack.move.startup && t < f.attack.move.startup + f.attack.move.active;
}

function attackFinished(f) {
  if (!f.attack) return true;
  const m = f.attack.move;
  return f.stateTime >= m.startup + m.active + m.recovery;
}

export function updateFighter(f, foe, act, dt, events) {
  f.stateTime += dt;
  const dirToFoe = foe.x >= f.x ? 1 : -1;
  f.facing = dirToFoe;

  if (f.state === STATE.KO) {
    f.vx = 0;
    return;
  }
  if (f.state === STATE.HIT) {
    // Stagger: pushed back, then free again.
    f.x += f.vx * dt;
    f.vx *= Math.pow(0.001, dt);
    if (f.stateTime >= 0.28) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
    clampToArena(f, foe);
    return;
  }
  if (isAttacking(f)) {
    if (attackFinished(f)) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.attack = null;
    }
    clampToArena(f, foe);
    return;
  }

  // Standing / walking / jumping / blocking.
  const moveDir = (act.right ? 1 : 0) - (act.left ? 1 : 0);
  // Holding the block key always blocks; holding away blocks only when
  // the foe is close, so a fighter can still walk away at range.
  const nearFoe = Math.abs(foe.x - f.x) < 240;
  f.blocking = f.onGround && (act.block || (act.away && nearFoe));
  if (f.blocking) {
    f.state = STATE.BLOCK;
    f.vx = 0;
  } else if (!f.onGround) {
    f.state = STATE.JUMP;
    f.vx = moveDir * f.def.speed * 0.85;
  } else if (act.jump) {
    f.vy = -f.def.jump;
    f.onGround = false;
    f.state = STATE.JUMP;
    events.push({ type: 'jump' });
  } else if (moveDir !== 0) {
    f.state = STATE.WALK;
    f.vx = moveDir * f.def.speed;
    f.walkPhase += dt * 11;
  } else {
    f.state = STATE.IDLE;
    f.vx = 0;
  }

  // Attacks (ground only; a jump attack is just a jump for now).
  if (f.onGround && !f.blocking) {
    if (act.special && f.meter >= MOVES.special.cost) {
      f.meter -= MOVES.special.cost;
      startAttack(f, 'special');
      events.push({ type: 'special', fighter: f });
    } else if (act.heavy) {
      startAttack(f, 'heavy');
      events.push({ type: 'whoosh' });
    } else if (act.light) {
      startAttack(f, 'light');
      events.push({ type: 'whoosh' });
    }
  }

  // Gravity and the floor.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
      f.state = STATE.IDLE;
      f.stateTime = 0;
    }
  }
  f.x += f.vx * dt;
  clampToArena(f, foe);
}

function clampToArena(f, foe) {
  if (f.x < ARENA.left) f.x = ARENA.left;
  if (f.x > ARENA.right) f.x = ARENA.right;
  // Bodies never overlap: push the two fighters apart.
  const gap = Math.abs(f.x - foe.x);
  const minGap = 58;
  if (gap < minGap && f.y > GROUND_Y - 40 && foe.y > GROUND_Y - 40) {
    const push = (minGap - gap) / 2;
    const dir = f.x < foe.x ? -1 : 1;
    f.x += dir * push;
    foe.x -= dir * push;
    if (f.x < ARENA.left) f.x = ARENA.left;
    if (f.x > ARENA.right) f.x = ARENA.right;
  }
}
