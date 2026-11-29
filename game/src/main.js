// Duel Fighters: Night Market Clash — entry point and game loop.
// Owns the game object, the fixed 60 Hz step, the screens, the buttons
// and the wiring between input, fighters, combat and render. The loop is
// a plain requestAnimationFrame with a clamped delta; the fight itself
// always advances in fixed steps so replays and screenshots are stable.

import { FIGHTERS, ROUND_TIME, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { P1_KEYS, P2_KEYS, createInput } from './input.js';
import { createFighter, updateFighter } from './fighters.js';
import {
  createCombat,
  endRoundByTimeout,
  nextRound,
  resolveMelee,
  showBanner,
  spawnProjectile,
  startMatch,
  updateParticles,
  updateProjectiles,
} from './combat.js';
import { buildStage } from './stage.js';
import { SCREEN, render } from './render.js';
import { applyShot } from './shots.js';

const STEP = 1 / 60;

function createGame() {
  const game = {
    screen: SCREEN.TITLE,
    screenTime: 0,
    round: 1,
    wins: [0, 0],
    timer: ROUND_TIME,
    fighters: [createFighter(FIGHTERS.ember, 0), createFighter(FIGHTERS.frost, 1)],
    combat: createCombat(),
    stage: buildStage(20261129),
    events: [],
    roundWinner: null,
    roundCause: null,
    frozenTime: null,
    scriptedInput: null,
    time: 0,
    buttons: {
      start: { x: 490, y: 566, w: 300, h: 62, label: 'START FIGHT' },
      rematch: { x: 490, y: 620, w: 300, h: 62, label: 'REMATCH' },
    },
    hoverButton: null,
    audio: createAudio(),
    input: createInput(),
  };
  return game;
}

function playEvents(game) {
  for (const e of game.events) {
    if (e.type === 'special') {
      spawnProjectile(game.combat, e.fighter);
      game.audio.play('special');
    } else {
      game.audio.play(e.type);
    }
  }
  game.events.length = 0;
}

function readInputs(game) {
  if (game.scriptedInput) return game.scriptedInput;
  const input = game.input;
  return {
    p1: input.readPlayer(P1_KEYS, game.fighters[0].facing),
    p2: input.readPlayer(P2_KEYS, game.fighters[1].facing),
  };
}

function fixedStep(game, dt) {
  const combat = game.combat;
  game.screenTime += dt;
  if (combat.bannerTime > 0) combat.bannerTime -= dt;

  if (game.screen === SCREEN.INTRO) {
    if (game.screenTime >= 1.1 && combat.banner && combat.banner.text.startsWith('ROUND')) {
      showBanner(game, 'FIGHT!', '', 0.7);
      game.audio.play('fight');
    }
    if (game.screenTime >= 1.8) {
      game.screen = SCREEN.FIGHT;
      game.screenTime = 0;
      combat.banner = null;
      combat.bannerTime = 0;
    }
    updateParticles(combat, dt);
    return;
  }

  if (game.screen === SCREEN.ROUND_END) {
    updateParticles(combat, dt);
    return;
  }

  if (game.screen === SCREEN.MATCH_END || game.screen === SCREEN.TITLE) {
    // Idle fighters sway on the title / victory screens.
    game.time += dt;
    updateParticles(combat, dt);
    return;
  }

  // FIGHT screen.
  const slow = combat.slowmo > 0 ? 0.35 : 1;
  const step = dt * slow;
  if (combat.hitstop > 0) {
    updateParticles(combat, dt);
    return;
  }
  game.timer -= step;
  if (game.timer <= 0) {
    game.timer = 0;
    endRoundByTimeout(game);
    playEvents(game);
    return;
  }
  const acts = readInputs(game);
  const events = [];
  updateFighter(game.fighters[0], game.fighters[1], acts.p1, step, events);
  updateFighter(game.fighters[1], game.fighters[0], acts.p2, step, events);
  game.events.push(...events);
  resolveMelee(game);
  updateProjectiles(game, step);
  updateParticles(combat, step);
  game.time += step;
}

function handleButtons(game) {
  const input = game.input;
  const mx = input.mouse.x;
  const my = input.mouse.y;
  game.hoverButton = null;
  const active = game.screen === SCREEN.TITLE ? game.buttons.start
    : game.screen === SCREEN.MATCH_END ? game.buttons.rematch : null;
  if (!active) return;
  if (mx >= active.x && mx <= active.x + active.w && my >= active.y && my <= active.y + active.h) {
    game.hoverButton = active;
    if (input.mouse.clicked) {
      game.audio.ensure();
      game.audio.play('click');
      if (game.screen === SCREEN.TITLE) startMatch(game);
      else startMatch(game);
    }
  }
}

function handleKeys(game) {
  const input = game.input;
  if (input.wasPressed('KeyM')) {
    const muted = game.audio.toggleMute();
    game.muted = muted;
  }
  if (input.wasPressed('KeyR')) {
    game.audio.ensure();
    startMatch(game);
    return;
  }
  if (input.wasPressed('Enter')) {
    game.audio.ensure();
    if (game.screen === SCREEN.TITLE) startMatch(game);
    else if (game.screen === SCREEN.ROUND_END) nextRound(game);
    else if (game.screen === SCREEN.MATCH_END) startMatch(game);
  }
}

function frame(game, ctx, canvas, now) {
  const dt = Math.min(0.05, (now - (game.lastNow || now)) / 1000 || 0);
  game.lastNow = now;
  if (game.frozenTime === null) {
    let acc = (game.acc || 0) + dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      fixedStep(game, STEP);
      playEvents(game);
      acc -= STEP;
      guard += 1;
    }
    game.acc = acc;
    handleKeys(game);
    handleButtons(game);
  }
  render(ctx, game, game.frozenTime !== null ? game.frozenTime : game.time);
  game.input.endFrame();
  requestAnimationFrame((t) => frame(game, ctx, canvas, t));
}

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  return scale;
}

export function boot() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const game = createGame();
  game.fixedStep = (dt) => {
    fixedStep(game, dt);
    playEvents(game);
  };
  game.input.attach(canvas);
  game.input.scale = fitCanvas(canvas);
  window.addEventListener('resize', () => {
    game.input.scale = fitCanvas(canvas);
  });

  // Screenshot scenes: ?shot=title|play|special|ko — staged through the
  // real game logic, then frozen so the frame is deterministic.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  if (shot) {
    applyShot(game, shot, seed);
    // Render one frozen frame immediately; the loop keeps repainting it.
    render(ctx, game, game.frozenTime);
    game.input.endFrame();
    requestAnimationFrame((t) => frame(game, ctx, canvas, t));
  } else {
    requestAnimationFrame((t) => frame(game, ctx, canvas, t));
  }

  // Test hook: the play-test driver reads the live state through this.
  window.__fightGame = {
    game,
    get screen() { return game.screen; },
    get timer() { return game.timer; },
    get round() { return game.round; },
    get wins() { return [...game.wins]; },
    get fighters() {
      return game.fighters.map((f) => ({
        name: f.def.name,
        x: Math.round(f.x),
        y: Math.round(f.y),
        hp: Math.round(f.hp),
        meter: Math.round(f.meter),
        state: f.state,
        wins: f.wins,
      }));
    },
    get projectiles() { return game.combat.projectiles.length; },
    get particles() { return game.combat.particles.length; },
  };
  return game;
}

boot();
