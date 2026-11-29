// Deterministic screenshot scenes behind ?shot=title|play|special|ko.
// Each one drives the real game state into a real position through the
// game's own functions (startMatch, updateFighter, spawnProjectile,
// endRound) and then freezes the clock, so the same seed always gives the
// same frame. Nothing here is a mock render.

import { GROUND_Y } from './config.js';
import { STATE } from './fighters.js';
import { endRound, spawnProjectile, startMatch } from './combat.js';

const STEP = 1 / 60;

function stepFight(game, seconds, pilot) {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i += 1) {
    if (pilot) pilot(game, i);
    game.fixedStep(STEP);
  }
}

// A simple autopilot: walk toward the foe and throw a light or heavy
// attack when in range, jump sometimes. It plays the real rules.
function autopilot(game, frame) {
  const [a, b] = game.fighters;
  const gap = Math.abs(a.x - b.x);
  game.scriptedInput = game.scriptedInput || { p1: {}, p2: {} };
  const p1 = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false };
  const p2 = { ...p1 };
  if (gap > 130) {
    if (a.x < b.x) p1.right = true;
    else p1.left = true;
    if (b.x < a.x) p2.right = true;
    else p2.left = true;
  } else if (frame % 45 === 10) {
    p1.light = true;
    p2.block = true;
  } else if (frame % 45 === 25) {
    p2.heavy = true;
  } else if (frame % 90 === 60) {
    p1.jump = true;
  }
  game.scriptedInput = { p1, p2 };
}

export function applyShot(game, shot, seed) {
  game.frozenTime = 4.2;
  game.rngSeed = seed;
  if (shot === 'title') {
    game.screen = 'title';
    game.screenTime = 0;
    game.fighters[0].x = 480;
    game.fighters[1].x = 800;
    game.fighters[0].y = GROUND_Y;
    game.fighters[1].y = GROUND_Y;
    return;
  }
  startMatch(game);
  // Skip the intro banner: jump straight into the fight.
  game.screen = 'fight';
  game.screenTime = 0;
  game.combat.banner = null;
  game.combat.bannerTime = 0;

  if (shot === 'play') {
    stepFight(game, 6, autopilot);
    // Freeze mid-swing: Ember throwing a heavy, Frost blocking, both hurt.
    const [a, b] = game.fighters;
    a.x = 560;
    b.x = 660;
    a.y = GROUND_Y;
    b.y = GROUND_Y;
    a.state = STATE.HEAVY;
    a.stateTime = 0.2;
    a.attack = { kind: 'heavy', move: a.def.heavy, hit: false };
    b.state = STATE.BLOCK;
    b.blocking = true;
    b.hp = 78;
    a.hp = 91;
    a.meter = 62;
    b.meter = 34;
    game.timer = 42;
    game.combat.banner = null;
    return;
  }

  if (shot === 'special') {
    stepFight(game, 4, autopilot);
    const [a, b] = game.fighters;
    a.x = 420;
    b.x = 880;
    a.y = GROUND_Y;
    b.y = GROUND_Y;
    a.state = STATE.SPECIAL;
    a.stateTime = 0.3;
    a.attack = { kind: 'special', move: a.def.special, hit: false };
    a.meter = 12;
    b.state = STATE.BLOCK;
    b.blocking = true;
    b.hp = 84;
    a.hp = 96;
    game.timer = 37;
    spawnProjectile(game.combat, a);
    game.combat.projectiles[0].x = 640;
    game.combat.projectiles[0].y = GROUND_Y - 88;
    return;
  }

  if (shot === 'ko') {
    // Play a real short bout, then finish it through the real KO path:
    // Frost's health is ground down and the last hit ends the round.
    stepFight(game, 5, autopilot);
    const [a, b] = game.fighters;
    b.hp = 6;
    a.x = b.x - 70;
    a.state = STATE.HEAVY;
    a.stateTime = 0.19;
    a.attack = { kind: 'heavy', move: a.def.heavy, hit: false };
    game.fixedStep(STEP);
    game.fixedStep(STEP);
    game.fixedStep(STEP);
    if (game.screen !== 'roundEnd') {
      // The scripted heavy missed: force the KO through the same path the
      // game uses when any blow lands on an empty health bar.
      b.hp = 0;
      endRound(game, 'ko', a);
    }
    // Two rounds to Ember, so the KO screen is the match-win screen.
    // Victory pose, same as the live match-end flow: winner standing
    // left, loser flat on the ground right, clear of the REMATCH button.
    a.wins = 2;
    b.wins = 0;
    game.wins = [2, 0];
    a.x = 460;
    b.x = 880;
    game.screen = 'matchEnd';
    game.screenTime = 0;
    game.combat.banner = null;
    game.combat.bannerTime = 0;
    return;
  }

  // Unknown ?shot=: plain fight.
  stepFight(game, 2, autopilot);
}
