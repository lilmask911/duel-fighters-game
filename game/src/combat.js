// Combat: hit detection, damage, projectiles, hit sparks, and the
// round / match flow (round banners, timer, KO, best of three).
// Nothing here draws anything; it only changes the game state, and the
// render module reads that state.

import { GROUND_Y, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { STATE, attackIsActive, isAttacking, resetFighter } from './fighters.js';

export function createCombat() {
  return {
    projectiles: [],
    particles: [],
    hitstop: 0,
    shake: 0,
    slowmo: 0,
    banner: null,
    bannerTime: 0,
  };
}

export function spawnSparks(combat, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    combat.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 120,
      life: 0.28 + Math.random() * 0.2,
      maxLife: 0.45,
      color,
      size: 2 + Math.random() * 4,
    });
  }
}

export function spawnProjectile(combat, fighter) {
  combat.projectiles.push({
    owner: fighter,
    x: fighter.x + fighter.facing * 55,
    y: fighter.y - 88,
    vx: fighter.facing * PROJECTILE.speed,
    life: PROJECTILE.life,
    def: fighter.def,
  });
}

function hurtBox(f) {
  return { left: f.x - 30, right: f.x + 30, top: f.y - f.height, bottom: f.y };
}

// A melee hit lands when the attacker's active hitbox overlaps the
// defender's body and the defender is in front of the attacker.
function meleeConnects(att, def) {
  const move = att.attack.move;
  const reach = move.range;
  const front = att.x + att.facing * reach;
  const near = Math.min(att.x, front);
  const far = Math.max(att.x, front);
  const body = hurtBox(def);
  const overlapX = far > body.left && near < body.right;
  const overlapY = att.y - 110 < body.bottom && att.y > body.top - 20;
  return overlapX && overlapY;
}

function applyHit(game, att, def, damage, opts) {
  const blocked = def.blocking && def.onGround && def.facing === -att.facing;
  const finalDamage = blocked ? Math.max(1, Math.floor(damage * 0.15)) : damage;
  def.hp = Math.max(0, def.hp - finalDamage);
  att.meter = Math.min(100, att.meter + (opts.meter || 8));
  def.meter = Math.min(100, def.meter + 4);
  const hx = def.x - def.facing * 26;
  const hy = def.y - 92;
  if (blocked) {
    spawnSparks(game.combat, hx, hy, '#bfe9ff', 8, 260);
    game.events.push({ type: 'block' });
  } else {
    spawnSparks(game.combat, hx, hy, '#ffd23d', opts.heavy ? 18 : 11, opts.heavy ? 520 : 380);
    def.state = STATE.HIT;
    def.stateTime = 0;
    def.vx = att.facing * (opts.push || 160);
    def.attack = null;
    game.combat.hitstop = opts.hitstop || 0.05;
    if (opts.heavy) game.combat.shake = 9;
    game.events.push({ type: opts.heavy ? 'heavy' : 'light' });
  }
  if (def.hp <= 0) endRound(game, 'ko', att);
}

export function resolveMelee(game) {
  const [a, b] = game.fighters;
  for (const [att, def] of [[a, b], [b, a]]) {
    if (!isAttacking(att) || !att.attack || att.attack.hit) continue;
    if (att.attack.kind === 'special') continue;
    if (!attackIsActive(att)) continue;
    if (meleeConnects(att, def)) {
      att.attack.hit = true;
      const move = att.attack.move;
      applyHit(game, att, def, move.damage, {
        heavy: att.attack.kind === 'heavy',
        hitstop: move.hitstop,
        push: move.push,
        meter: move.meter,
      });
    }
  }
}

export function updateProjectiles(game, dt) {
  const combat = game.combat;
  for (let i = combat.projectiles.length - 1; i >= 0; i -= 1) {
    const p = combat.projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    spawnSparks(combat, p.x, p.y, p.def.projectile.color, 1, 60);
    const foe = p.owner === game.fighters[0] ? game.fighters[1] : game.fighters[0];
    const body = hurtBox(foe);
    const hit = p.x > body.left - PROJECTILE.radius && p.x < body.right + PROJECTILE.radius
      && p.y > body.top && p.y < body.bottom;
    if (hit) {
      applyHit(game, p.owner, foe, PROJECTILE.damage, { heavy: true, hitstop: 0.08, push: 260, meter: 10 });
      game.events.push({ type: 'projectileHit' });
      combat.projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < 40 || p.x > 1240) combat.projectiles.splice(i, 1);
  }
}

export function updateParticles(combat, dt) {
  for (let i = combat.particles.length - 1; i >= 0; i -= 1) {
    const p = combat.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.life -= dt;
    if (p.life <= 0) combat.particles.splice(i, 1);
  }
  if (combat.hitstop > 0) combat.hitstop -= dt;
  if (combat.shake > 0) combat.shake = Math.max(0, combat.shake - dt * 26);
  if (combat.slowmo > 0) combat.slowmo -= dt;
}

export function showBanner(game, text, sub, dur) {
  game.combat.banner = { text, sub: sub || '' };
  game.combat.bannerTime = dur;
}

// A round ends by KO or by the clock. The winner takes a pip; two pips
// ends the match. The loser drops to their knees (KO state).
export function endRound(game, cause, winner) {
  if (game.screen !== 'fight') return;
  const loser = winner === game.fighters[0] ? game.fighters[1] : game.fighters[0];
  loser.state = STATE.KO;
  loser.stateTime = 0;
  loser.attack = null;
  winner.state = STATE.WIN;
  winner.stateTime = 0;
  winner.attack = null;
  winner.wins += 1;
  game.roundWinner = winner;
  game.roundCause = cause;
  syncWins(game);
  game.screen = 'roundEnd';
  game.screenTime = 0;
  game.combat.slowmo = 0.9;
  game.combat.shake = 14;
  showBanner(game, cause === 'ko' ? 'K.O.!' : 'TIME UP', `${winner.def.name} takes the round`, 2.2);
  game.events.push({ type: 'ko' });
}

export function endRoundByTimeout(game) {
  const [a, b] = game.fighters;
  if (a.hp === b.hp) {
    // A drawn round: nobody takes a pip, replay the round.
    game.roundWinner = null;
    game.roundCause = 'draw';
    game.screen = 'roundEnd';
    game.screenTime = 0;
    showBanner(game, 'DRAW', 'Round replayed', 2.2);
    return;
  }
  endRound(game, 'time', a.hp > b.hp ? a : b);
}

export function nextRound(game) {
  if (game.roundWinner && game.roundWinner.wins >= ROUNDS_TO_WIN) {
    game.screen = 'matchEnd';
    game.screenTime = 0;
    game.combat.banner = null;
    game.combat.bannerTime = 0;
    // Victory pose: winner standing left, loser flat on the ground right,
    // clear of the REMATCH button.
    const loser = game.roundWinner === game.fighters[0] ? game.fighters[1] : game.fighters[0];
    game.roundWinner.x = 460;
    game.roundWinner.y = GROUND_Y;
    loser.x = 880;
    loser.y = GROUND_Y;
    game.events.push({ type: 'win' });
    return;
  }
  if (game.roundCause !== 'draw') game.round += 1;
  resetFighter(game.fighters[0], 0);
  resetFighter(game.fighters[1], 1);
  game.timer = ROUND_TIME;
  game.screen = 'intro';
  game.screenTime = 0;
  showBanner(game, `ROUND ${game.round}`, '', 1.1);
  game.events.push({ type: 'round' });
}

export function startMatch(game) {
  game.fighters[0].wins = 0;
  game.fighters[1].wins = 0;
  game.wins = [0, 0];
  game.round = 1;
  resetFighter(game.fighters[0], 0);
  resetFighter(game.fighters[1], 1);
  game.timer = ROUND_TIME;
  game.screen = 'intro';
  game.screenTime = 0;
  showBanner(game, 'ROUND 1', '', 1.1);
  game.events.push({ type: 'round' });
}

// Keep the pip counts in one place for the HUD and the match-end screen.
export function syncWins(game) {
  game.wins = [game.fighters[0].wins, game.fighters[1].wins];
}
