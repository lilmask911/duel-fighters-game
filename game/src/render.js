// Rendering: fighters, projectiles, particles, the HUD and every screen
// (title, round intro, round end, match end). All drawing is plain canvas
// paths, so the game needs no image assets at all.

import { COLORS, GROUND_Y, VIEW } from './config.js';
import { STATE } from './fighters.js';
import { drawStage } from './stage.js';

export const SCREEN = {
  TITLE: 'title',
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight, outline) {
  ctx.font = `${weight || 800} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---- Fighters -----------------------------------------------------------

function drawFighter(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  const x = f.x;
  const y = f.y;
  const crouch = f.state === STATE.CROUCH || (f.state === STATE.BLOCK && f.y === GROUND_Y);
  const bob = f.state === STATE.IDLE ? Math.sin(t * 3 + f.side * 2) * 2 : 0;
  const lean = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 4 : 0;
  const top = y - f.height + bob;
  const hipY = y - 58 + bob;
  const shoulderY = top + 34;

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(dir, 1);

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, GROUND_Y + 8, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === STATE.KO) {
    // Knocked flat on the ground.
    ctx.fillStyle = d.dark;
    roundRect(ctx, -70, GROUND_Y - 26, 140, 26, 12);
    ctx.fill();
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.arc(-84, GROUND_Y - 30, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.arc(-84, GROUND_Y - 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const bodyH = crouch ? 92 : f.height;
  const topY = y - bodyH + bob;

  // Legs.
  ctx.fillStyle = d.cloth;
  const step = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 14 : 0;
  ctx.fillRect(-16 + step, hipY, 14, y - hipY);
  ctx.fillRect(2 - step, hipY, 14, y - hipY);
  // Torso.
  ctx.fillStyle = d.body;
  roundRect(ctx, -24, topY + 30, 48, hipY - topY - 26, 10);
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-24, hipY - 8, 48, 8);
  // Head.
  ctx.fillStyle = d.body;
  ctx.beginPath();
  ctx.arc(2, topY + 16, 17, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: a determined slit facing the foe.
  ctx.fillStyle = '#fff';
  ctx.fillRect(6, topY + 11, 9, 5);
  ctx.fillStyle = '#1a1026';
  ctx.fillRect(10, topY + 12, 4, 3);

  if (d.id === 'ember') {
    // Flame hair and a red scarf.
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(-14, topY + 12);
    ctx.quadraticCurveTo(-22, topY - 14, -6, topY - 4);
    ctx.quadraticCurveTo(-2, topY - 20, 4, topY - 6);
    ctx.quadraticCurveTo(12, topY - 16, 16, topY + 6);
    ctx.quadraticCurveTo(8, topY + 2, 2, topY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(-20, topY + 34);
    ctx.quadraticCurveTo(-44, topY + 40 + Math.sin(t * 5) * 4, -38, topY + 58);
    ctx.lineTo(-22, topY + 46);
    ctx.closePath();
    ctx.fill();
    // Fists: bare knuckles, wrapped.
    ctx.fillStyle = '#f2c9a0';
  } else {
    // Frost: a monk's topknot and a long staff held across the body.
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.arc(0, topY - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.dark;
    ctx.fillRect(-3, topY + 2, 6, 6);
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-34, shoulderY + 34);
    ctx.lineTo(38, shoulderY - 6);
    ctx.stroke();
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.arc(38, shoulderY - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
  }

  // Arms: pose depends on the state.
  const armY = shoulderY + 6;
  if (f.state === STATE.BLOCK) {
    ctx.fillStyle = d.body;
    ctx.fillRect(8, armY - 4, 34, 10);
    ctx.fillRect(8, armY + 8, 34, 10);
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(44, armY + 1, 8, 0, Math.PI * 2);
    ctx.arc(44, armY + 13, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === STATE.LIGHT || f.state === STATE.HEAVY) {
    // Punch extended forward; heavy leans the whole body in.
    const ext = f.state === STATE.HEAVY ? 62 : 44;
    const punch = attackProgress(f);
    const reach = ext * punch;
    ctx.fillStyle = d.body;
    ctx.fillRect(10, armY - 4, 18 + reach, 10);
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(28 + reach, armY + 1, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.body;
    ctx.fillRect(-6, armY + 10, 22, 9);
  } else if (f.state === STATE.SPECIAL) {
    // Both palms forward, channelling the projectile.
    ctx.fillStyle = d.body;
    ctx.fillRect(8, armY - 4, 30, 9);
    ctx.fillRect(8, armY + 8, 30, 9);
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.arc(44, armY + 5, 9 + Math.sin(t * 14) * 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === STATE.HIT) {
    ctx.fillStyle = d.body;
    ctx.fillRect(-34, armY - 4, 26, 9);
    ctx.fillRect(-34, armY + 8, 26, 9);
  } else {
    // Guard: fists up.
    const guardBob = Math.sin(t * 3 + f.side) * 2;
    ctx.fillStyle = d.body;
    ctx.fillRect(6, armY - 2 + guardBob, 26, 9);
    ctx.fillRect(6, armY + 10 - guardBob, 26, 9);
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(34, armY + 2 + guardBob, 8, 0, Math.PI * 2);
    ctx.arc(34, armY + 14 - guardBob, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Block shimmer.
  if (f.state === STATE.BLOCK) {
    ctx.strokeStyle = 'rgba(191, 233, 255, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + dir * 40, y - 78, 34, -1.2, 1.2);
    ctx.stroke();
  }
  void lean;
}

// 0..1 across the active window of the current attack, for the punch reach.
function attackProgress(f) {
  if (!f.attack) return 0;
  const m = f.attack.move;
  const t = f.stateTime;
  if (t < m.startup) return t / m.startup;
  if (t < m.startup + m.active) return 1;
  return Math.max(0, 1 - (t - m.startup - m.active) / m.recovery);
}

// ---- Projectiles and particles ------------------------------------------

function drawProjectiles(ctx, game) {
  for (const p of game.combat.projectiles) {
    const c = p.def.projectile;
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 58);
    glow.addColorStop(0, c.core);
    glow.addColorStop(0.35, c.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.core;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(p.x - Math.sign(p.vx) * 22, p.y, 9, 0, Math.PI * 2);
    ctx.arc(p.x - Math.sign(p.vx) * 38, p.y + 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.combat.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ------------------------------------------------------------------

function healthBar(ctx, x, y, w, frac, flip) {
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#3a1220';
  ctx.fillRect(x, y, w, 20);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, frac > 0.25 ? COLORS.hpFull : COLORS.hpLow);
  grad.addColorStop(1, frac > 0.25 ? '#ff8a3c' : '#ff2e4c');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, 20);
  else ctx.fillRect(x, y, fw, 20);
  ctx.strokeStyle = COLORS.hudFrame;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 20);
  // Damage pips: a white tick every quarter of the bar.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 1; i < 4; i += 1) ctx.fillRect(x + (w * i) / 4 - 1, y, 2, 20);
}

function drawHud(ctx, game) {
  const [p1, p2] = game.fighters;
  const barW = 470;
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, 24, 18, 1232, 96, 10);
  ctx.fill();
  text(ctx, p1.def.name, 40, 40, 24, p1.def.accent, 'left', 900);
  text(ctx, p2.def.name, 1240, 40, 24, p2.def.accent, 'right', 900);
  healthBar(ctx, 40, 56, barW, p1.hp / 100, false);
  healthBar(ctx, 770, 56, barW, p2.hp / 100, true);

  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < p1.wins ? COLORS.hpFull : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 26, 92, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? COLORS.hpFull : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1224 - i * 26, 92, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Centre timer.
  ctx.fillStyle = '#1a1026';
  roundRect(ctx, 590, 30, 100, 62, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudFrame;
  ctx.lineWidth = 2;
  ctx.strokeRect(590, 30, 100, 62);
  text(ctx, String(Math.max(0, Math.ceil(game.timer))), 640, 62, 40, '#fff', 'center', 900);

  // Super meters.
  text(ctx, 'SUPER', 40, 128, 13, '#9fb4c8', 'left', 800);
  text(ctx, 'SUPER', 1240, 128, 13, '#9fb4c8', 'right', 800);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(40, 136, 240, 10);
  ctx.fillRect(1000, 136, 240, 10);
  ctx.fillStyle = COLORS.meter;
  ctx.fillRect(40, 136, 240 * (p1.meter / 100), 10);
  ctx.fillRect(1240 - 240 * (p2.meter / 100), 136, 240 * (p2.meter / 100), 10);
  if (p1.meter >= 50) text(ctx, 'SPECIAL READY — H', 40, 162, 13, '#ffd23d', 'left', 800);
  if (p2.meter >= 50) text(ctx, 'SPECIAL READY — /', 1240, 162, 13, '#ffd23d', 'right', 800);

  text(ctx, `ROUND ${game.round}`, 640, 105, 14, '#efe6f7', 'center', 800);
}

// ---- Banners and screens --------------------------------------------------

function drawBanner(ctx, game) {
  const b = game.combat.banner;
  if (!b || game.combat.bannerTime <= 0) return;
  const alpha = Math.min(1, game.combat.bannerTime * 2);
  ctx.globalAlpha = alpha;
  text(ctx, b.text, 640, 300, 84, COLORS.banner, 'center', 900, '#1a1026');
  if (b.sub) text(ctx, b.sub, 640, 368, 26, '#fff', 'center', 800, '#1a1026');
  ctx.globalAlpha = 1;
}

function drawButton(ctx, btn, hover) {
  ctx.fillStyle = hover ? '#ffd23d' : '#e8a91c';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#1a1026';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 26, '#1a1026', 'center', 900);
}

export function drawTitle(ctx, game, t) {
  text(ctx, 'DUEL FIGHTERS', 640, 150, 76, COLORS.banner, 'center', 900, '#1a1026');
  text(ctx, 'NIGHT MARKET CLASH', 640, 214, 30, '#fff', 'center', 800, '#1a1026');
  // The two fighters face off on the title screen.
  drawFighter(ctx, game.fighters[0], t);
  drawFighter(ctx, game.fighters[1], t);
  text(ctx, 'VS', 640, 470, 44, '#ff5a3c', 'center', 900, '#1a1026');
  text(ctx, 'Two players · one keyboard · best of three rounds', 640, 540, 20, '#e8ddf2', 'center', 800);
  const btn = game.buttons.start;
  drawButton(ctx, btn, game.hoverButton === btn);
  text(ctx, 'P1: A D move · W jump · S block · F light · G heavy · H special', 640, 648, 16, '#cbb8dd', 'center', 700);
  text(ctx, 'P2: ← → move · ↑ jump · ↓ block · , light · . heavy · / special', 640, 672, 16, '#cbb8dd', 'center', 700);
}

function drawMatchEnd(ctx, game) {
  const winner = game.fighters[0].wins >= 2 ? game.fighters[0] : game.fighters[1];
  const loser = winner === game.fighters[0] ? game.fighters[1] : game.fighters[0];
  ctx.fillStyle = 'rgba(10, 6, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, `${winner.def.name} WINS`, 640, 190, 72, winner.def.accent, 'center', 900, '#1a1026');
  text(ctx, `${winner.def.title} · ${game.wins[0]} — ${game.wins[1]}`, 640, 258, 26, '#fff', 'center', 800);
  text(ctx, `Final round: ${game.roundCause === 'ko' ? 'K.O.!' : 'time up'}`, 640, 298, 20, '#d8c8e8', 'center', 800);
  drawFighter(ctx, winner, 0);
  drawFighter(ctx, loser, 0);
  const btn = game.buttons.rematch;
  drawButton(ctx, btn, game.hoverButton === btn);
  text(ctx, 'Press R or click REMATCH to fight again', 640, 700, 18, '#cbb8dd', 'center', 700);
}

function drawRoundEnd(ctx, game) {
  const w = game.roundWinner;
  if (w) {
    text(ctx, `${w.def.name} TAKES ROUND ${game.round}`, 640, 470, 30, '#fff', 'center', 800, '#1a1026');
    text(ctx, `${game.wins[0]} — ${game.wins[1]}`, 640, 512, 24, COLORS.banner, 'center', 800, '#1a1026');
  } else {
    text(ctx, 'DRAW — ROUND REPLAYED', 640, 470, 30, '#fff', 'center', 800, '#1a1026');
  }
  text(ctx, 'Press Enter for the next round', 640, 560, 18, '#cbb8dd', 'center', 700);
}

// ---- Frame ------------------------------------------------------------------

export function render(ctx, game, t) {
  ctx.save();
  if (game.combat.shake > 0) {
    const s = game.combat.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawStage(ctx, game.stage, game.frozenTime !== null ? game.frozenTime : t);
  drawProjectiles(ctx, game);
  for (const f of game.fighters) drawFighter(ctx, f, t);
  drawParticles(ctx, game);
  if (game.screen !== SCREEN.TITLE) drawHud(ctx, game);
  if (game.screen === SCREEN.TITLE) drawTitle(ctx, game, t);
  if (game.screen === SCREEN.ROUND_END) drawRoundEnd(ctx, game);
  if (game.screen === SCREEN.MATCH_END) drawMatchEnd(ctx, game);
  drawBanner(ctx, game);
  // Dim the edges a touch so the HUD reads over the stage.
  ctx.restore();
}
