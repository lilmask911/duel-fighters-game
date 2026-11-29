// The night-market stage: a dusky street of paper lanterns, food stalls
// and string lights, drawn fresh every frame from a seeded layout so the
// screenshots are deterministic. It stays dark and low-contrast on purpose:
// the fighters and their hit sparks are the bright things on screen.

import { GROUND_Y, VIEW } from './config.js';
import { makeRng } from './rng.js';

export function buildStage(seed) {
  const rng = makeRng(seed);
  const lanterns = [];
  for (let i = 0; i < 9; i += 1) {
    lanterns.push({
      x: 60 + i * 140 + rng() * 40,
      y: 96 + rng() * 46,
      r: 22 + rng() * 12,
      hue: rng() < 0.6 ? '#ff5a3c' : '#ffb347',
      sway: rng() * Math.PI * 2,
    });
  }
  const stalls = [];
  for (let i = 0; i < 3; i += 1) {
    stalls.push({
      x: 30 + i * 560 + rng() * 60,
      w: 190 + rng() * 60,
      awning: ['#c0392b', '#2e7d6b', '#b03a6b'][i],
      goods: ['#ffd23d', '#ff8a5c', '#7fd4ff'][i],
    });
  }
  const windows = [];
  for (let i = 0; i < 14; i += 1) {
    windows.push({
      x: 40 + rng() * 1200,
      y: 150 + rng() * 140,
      w: 20 + rng() * 22,
      h: 26 + rng() * 26,
      lit: rng() < 0.7,
    });
  }
  const bulbs = [];
  for (let i = 0; i < 26; i += 1) {
    bulbs.push({ x: 40 + i * 48, y: 210 + Math.sin(i * 0.55) * 26, phase: rng() * 6.28 });
  }
  return { lanterns, stalls, windows, bulbs, seed };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStage(ctx, stage, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#1b1030');
  sky.addColorStop(0.55, '#3a1c46');
  sky.addColorStop(1, '#7a3040');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 4);

  // Moon and a few stars.
  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.arc(1120, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 230, 200, 0.35)';
  ctx.beginPath();
  ctx.arc(1108, 84, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 24; i += 1) {
    const sx = (i * 173) % 1200 + 30;
    const sy = (i * 97) % 150 + 20;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Distant rooftops and lit windows.
  ctx.fillStyle = '#241631';
  ctx.fillRect(0, 300, VIEW.width, 130);
  for (const w of stage.windows) {
    ctx.fillStyle = w.lit ? 'rgba(255, 210, 110, 0.4)' : 'rgba(48, 36, 66, 0.9)';
    ctx.fillRect(w.x, w.y, w.w, w.h);
  }
  ctx.fillStyle = '#1a1026';
  ctx.fillRect(0, 380, VIEW.width, 50);

  // Food stalls along the back, kept dark and plain so they never fight
  // the fighters: a dark body, a coloured awning, nothing bright at
  // fighter height.
  for (const s of stage.stalls) {
    ctx.fillStyle = '#241820';
    ctx.fillRect(s.x, 430, s.w, 120);
    ctx.fillStyle = s.awning;
    ctx.beginPath();
    ctx.moveTo(s.x - 8, 436);
    ctx.lineTo(s.x + s.w + 8, 436);
    ctx.lineTo(s.x + s.w - 6, 408);
    ctx.lineTo(s.x + 6, 408);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(s.x + 10 + i * ((s.w - 20) / 5), 408, 8, 28);
    ctx.fillStyle = 'rgba(255, 210, 110, 0.28)';
    ctx.fillRect(s.x + 14, 470, s.w - 28, 4);
  }

  // String lights sagging across the street.
  ctx.strokeStyle = 'rgba(20, 12, 24, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.quadraticCurveTo(640, 268, 1280, 190);
  ctx.stroke();
  for (const b of stage.bulbs) {
    const tw = 0.55 + 0.45 * Math.sin(t * 2 + b.phase);
    ctx.fillStyle = `rgba(255, 210, 110, ${tw.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Paper lanterns hanging from the top, gently swaying.
  for (const l of stage.lanterns) {
    const sway = Math.sin(t * 0.9 + l.sway) * 6;
    const lx = l.x + sway;
    ctx.strokeStyle = 'rgba(20, 12, 24, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l.x, 0);
    ctx.lineTo(lx, l.y - l.r);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx, l.y, 4, lx, l.y, l.r * 2.4);
    glow.addColorStop(0, 'rgba(255, 120, 60, 0.35)');
    glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - l.r * 2.4, l.y - l.r * 2.4, l.r * 4.8, l.r * 4.8);
    ctx.fillStyle = l.hue;
    ctx.beginPath();
    ctx.ellipse(lx, l.y, l.r * 0.78, l.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 140, 0.85)';
    ctx.beginPath();
    ctx.ellipse(lx, l.y, l.r * 0.42, l.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 30, 10, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(lx, l.y, l.r * 0.62, l.r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23d';
    ctx.fillRect(lx - 5, l.y - l.r - 6, 10, 6);
    ctx.fillRect(lx - 5, l.y + l.r, 10, 6);
  }

  // Street: dark cobbles with a warm pool of light in the middle.
  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW.height);
  ground.addColorStop(0, '#4a2f33');
  ground.addColorStop(1, '#241a20');
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = 'rgba(255, 190, 90, 0.10)';
  ctx.beginPath();
  ctx.ellipse(640, GROUND_Y + 62, 480, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 3; row += 1) {
    const y = GROUND_Y + 26 + row * 34;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#f5d76e';
  ctx.fillRect(0, GROUND_Y - 4, VIEW.width, 4);
}
