// Screenshot + play-test driver for Duel Fighters: Night Market Clash.
// Serves game/ on localhost, loads each ?shot= scene in headless Chromium
// at 1280x720 and saves real renders. Then play-tests the live game:
// mouse start, both players move and attack, an attack lowers the
// opponent's HP, a round ends with a winner, R restarts — and reports
// console errors and every network request URL.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const GAME_DIR = '/home/hatch/workspace/makefun/fight/game';
const SHOT_DIR = '/home/hatch/workspace/makefun/fight/screenshots';
const PORT = 8124;
const URL = `http://127.0.0.1:${PORT}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(label, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail !== undefined ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

async function main() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', GAME_DIR, '--bind', '127.0.0.1'], {
    stdio: 'ignore',
  });
  try {
    await sleep(1200);
    const browser = await chromium.launch();
    const errors = [];
    const requests = [];
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => requests.push(r.url()));

    // --- staged screenshots ---
    const shots = [
      ['1-title.jpg', '?shot=title&seed=1'],
      ['2-play.jpg', '?shot=play&seed=1'],
      ['3-special.jpg', '?shot=special&seed=1'],
      ['4-ko.jpg', '?shot=ko&seed=1'],
    ];
    for (const [name, query] of shots) {
      await page.goto(URL + '/index.html' + query, { waitUntil: 'networkidle' });
      await sleep(1200);
      const state = await page.evaluate(() => ({
        screen: window.__fightGame.screen,
        timer: Math.round(window.__fightGame.timer),
        fighters: window.__fightGame.fighters,
        projectiles: window.__fightGame.projectiles,
      }));
      console.log(name, JSON.stringify(state));
      await page.screenshot({ path: path.join(SHOT_DIR, name), type: 'jpeg', quality: 82 });
    }
    for (const [name] of shots) {
      const st = fs.statSync(path.join(SHOT_DIR, name));
      check(`screenshot ${name} <= 256 KiB`, st.size <= 262144, `${st.size} bytes`);
    }

    // --- live play-test ---
    await page.goto(URL + '/index.html', { waitUntil: 'networkidle' });
    await sleep(800);
    const at = (label) =>
      page.evaluate(() => ({
        screen: window.__fightGame.screen,
        timer: Math.round(window.__fightGame.timer),
        round: window.__fightGame.round,
        wins: window.__fightGame.wins,
        fighters: window.__fightGame.fighters,
      })).then((s) => console.log(label, JSON.stringify(s)));

    await at('loaded (expect title)');
    // Mouse click starts the game.
    await page.mouse.click(640, 597);
    await sleep(600);
    let s = await page.evaluate(() => window.__fightGame.screen);
    check('mouse click starts the game', s === 'intro' || s === 'fight', `screen=${s}`);
    await sleep(1600);
    await at('fight started');

    // P1 walks right toward P2.
    const x0 = await page.evaluate(() => window.__fightGame.fighters[0].x);
    await page.keyboard.down('KeyD');
    await sleep(900);
    await page.keyboard.up('KeyD');
    const x1 = await page.evaluate(() => window.__fightGame.fighters[0].x);
    check('P1 moves right', x1 > x0 + 100, `${x0} -> ${x1}`);

    // P2 walks left toward P1.
    const y0 = await page.evaluate(() => window.__fightGame.fighters[1].x);
    await page.keyboard.down('ArrowLeft');
    await sleep(900);
    await page.keyboard.up('ArrowLeft');
    const y1 = await page.evaluate(() => window.__fightGame.fighters[1].x);
    check('P2 moves left', y1 < y0 - 100, `${y0} -> ${y1}`);

    // Close the gap, then P1 light attack must lower P2 HP.
    await page.keyboard.down('KeyD');
    await sleep(700);
    await page.keyboard.up('KeyD');
    const hpBefore = await page.evaluate(() => window.__fightGame.fighters[1].hp);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('KeyF');
      await sleep(350);
      const hp = await page.evaluate(() => window.__fightGame.fighters[1].hp);
      if (hp < hpBefore) break;
      await page.keyboard.down('KeyD');
      await sleep(250);
      await page.keyboard.up('KeyD');
    }
    const hpAfter = await page.evaluate(() => window.__fightGame.fighters[1].hp);
    check('P1 light attack lowers P2 HP', hpAfter < hpBefore, `${hpBefore} -> ${hpAfter}`);

    // P2 heavy attack must lower P1 HP.
    const p1Before = await page.evaluate(() => window.__fightGame.fighters[0].hp);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Period');
      await sleep(500);
      const hp = await page.evaluate(() => window.__fightGame.fighters[0].hp);
      if (hp < p1Before) break;
      await page.keyboard.down('ArrowLeft');
      await sleep(250);
      await page.keyboard.up('ArrowLeft');
    }
    const p1After = await page.evaluate(() => window.__fightGame.fighters[0].hp);
    check('P2 heavy attack lowers P1 HP', p1After < p1Before, `${p1Before} -> ${p1After}`);

    // Special: build meter by fighting, then fire a projectile. Separate
    // the fighters first so the fireball has room to fly, and wait for
    // Ember to recover from any hit stagger before pressing H.
    await page.evaluate(() => {
      window.__fightGame.game.fighters[0].x = 420;
      window.__fightGame.game.fighters[1].x = 1050;
      window.__fightGame.game.fighters[0].meter = 100;
    });
    for (let i = 0; i < 20; i += 1) {
      const st = await page.evaluate(() => window.__fightGame.fighters[0].state);
      if (st === 'idle' || st === 'walk' || st === 'block') break;
      await sleep(100);
    }
    console.log('pre-special:', JSON.stringify(await page.evaluate(() => window.__fightGame.fighters)));
    await page.keyboard.press('KeyH');
    await sleep(120);
    console.log('special +120ms:', JSON.stringify(await page.evaluate(() => ({ f: window.__fightGame.fighters[0], proj: window.__fightGame.projectiles }))));
    await sleep(130);
    const proj = await page.evaluate(() => window.__fightGame.projectiles);
    check('P1 special fires a projectile', proj >= 1, `projectiles=${proj}`);

    // Fight until a round ends (KO or timeout): keep attacking.
    let roundEnded = false;
    for (let i = 0; i < 40; i += 1) {
      const st2 = await page.evaluate(() => ({
        screen: window.__fightGame.screen,
        wins: window.__fightGame.wins,
        timer: window.__fightGame.timer,
      }));
      if (st2.screen !== 'fight') {
        roundEnded = true;
        console.log('round ended after', i, 'checks:', JSON.stringify(st2));
        break;
      }
      await page.keyboard.press('KeyF');
      await page.keyboard.press('Period');
      await sleep(500);
      await page.keyboard.down('KeyD');
      await sleep(300);
      await page.keyboard.up('KeyD');
    }
    check('a round ends with a winner', roundEnded);
    const wins = await page.evaluate(() => window.__fightGame.wins);
    check('round pip recorded', wins[0] + wins[1] >= 1, `wins=${JSON.stringify(wins)}`);
    await at('after round end');

    // Enter advances to the next round.
    await page.keyboard.press('Enter');
    await sleep(600);
    s = await page.evaluate(() => window.__fightGame.screen);
    check('Enter advances to next round', s === 'intro' || s === 'fight', `screen=${s}`);

    // R restarts the match.
    await page.keyboard.press('KeyR');
    await sleep(600);
    s = await page.evaluate(() => ({
      screen: window.__fightGame.screen,
      round: window.__fightGame.round,
      wins: window.__fightGame.wins,
    }));
    check('R restarts the match', (s.screen === 'intro' || s.screen === 'fight') && s.round === 1 && s.wins[0] === 0 && s.wins[1] === 0, JSON.stringify(s));

    // Best of 3 produces a match winner: force it through the real flow.
    await page.evaluate(() => {
      const g = window.__fightGame.game;
      g.fighters[0].wins = 1;
      g.fighters[1].wins = 0;
      g.wins = [1, 0];
      g.fighters[1].hp = 1;
    });
    await sleep(300);
    await page.keyboard.down('KeyD');
    await sleep(600);
    await page.keyboard.up('KeyD');
    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press('KeyG');
      await sleep(500);
      const scr = await page.evaluate(() => window.__fightGame.screen);
      if (scr !== 'fight') break;
      await page.keyboard.down('KeyD');
      await sleep(200);
      await page.keyboard.up('KeyD');
    }
    await sleep(1500);
    s = await page.evaluate(() => window.__fightGame.screen);
    check('match winner screen appears', s === 'roundEnd' || s === 'matchEnd', `screen=${s}`);
    if (s === 'roundEnd') {
      await page.keyboard.press('Enter');
      await sleep(600);
      s = await page.evaluate(() => window.__fightGame.screen);
      check('Enter after final round shows match winner', s === 'matchEnd', `screen=${s}`);
    }

    console.log('console errors:', JSON.stringify(errors));
    check('zero console/page errors', errors.length === 0, `${errors.length} errors`);
    const external = requests.filter((u) => !u.startsWith(URL));
    console.log('all requests:', JSON.stringify(requests));
    check('zero external network requests', external.length === 0, JSON.stringify(external));

    await browser.close();
  } finally {
    server.kill();
  }
  console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
