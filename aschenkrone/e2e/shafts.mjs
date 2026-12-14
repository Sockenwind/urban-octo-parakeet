// The Glutschächte (V12): after the crown's choice the lift in the settlement leads down a new run; the HUD shows the
// run's clock and the floor's modifiers; the lift below tells what weighs on the next floor; the leaderboard opens
// from the lift and from the pause menu and marks the current run.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const checks = [];
const check = (name, ok, info = '') => {
  checks.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' – ' + info : ''}`);
};
const game = (f, a) => page.evaluate(f, a);
const settled = () => page.waitForFunction(() => window.__app.game.mode === 'play' && !window.__app.traveling, null, { timeout: 15000 });
const options = () => page.$$eval('.dialog .dlg-opt', (els) => els.map((e) => e.textContent ?? ''));
const lift = async (hub) => {
  await game((h) => window.__app.game.bus.emit('liftUse', { hub: h }), hub);
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
};

try {
  await page.goto(url + '?seed=8&floor=16&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);
  // a knight who broke the crown, back in the settlement
  await game(() => {
    const g = window.__app.game;
    g.progress.kingKilled = true;
    g.progress.ending = 'broken';
    g.progress.maxFloor = 16;
    g.hero.level = 38;
    g.recomputeStats();
    g.god = true;
    g.startHub('lift');
  });
  await settled();

  await lift(true);
  const top = await options();
  check('the lift offers the shafts and their leaderboard', top.some((o) => o.includes('Glutschächte (neuer Abstieg)')) && top.some((o) => o.includes('Bestenliste')), top.join(' | '));
  check('… and keeps every answer on a number key (the acts’ floors one step in)', top.length <= 9 && top.some((o) => o.includes('drei Akte')), `${top.length} answers`);
  await page.locator('.dlg-opt', { hasText: 'drei Akte' }).click();
  const acts = await options();
  check('the acts’ floors are one step in', acts.some((o) => o.includes('Ebene 15')) && acts.some((o) => o.includes('Zurück')), acts.join(' | '));
  await page.locator('.dlg-opt', { hasText: 'Zurück' }).click();
  await page.locator('.dlg-opt', { hasText: 'Glutschächte (neuer Abstieg)' }).click();
  await page.waitForFunction(() => window.__app.game.floor === 17, null, { timeout: 15000 });
  await settled();
  await page.waitForTimeout(1500);
  const label = (await page.textContent('.floor-label')) ?? '';
  const track = (await page.textContent('.shaft-track')) ?? '';
  const mods = await game(() => window.__app.game.mods.length);
  check('the first shaft floor has its name', label.includes('Glutschacht 1'), label);
  check('the HUD shows the run’s clock and the modifier', track.includes('Abstieg') && mods === 1 && (await page.isVisible('.shaft-track')), track);
  await page.screenshot({ path: 'shots/e2e-shaft.png' });

  // the lift at the end of a shaft floor names what weighs on the next one
  await lift(false);
  const below = (await page.textContent('.dialog .dlg-text')) ?? '';
  check('the lift below names the next floor’s modifiers', below.includes('Darunter lastet'), below);
  await page.locator('.dlg-opt', { hasText: 'Glutschacht 2' }).click();
  await page.waitForFunction(() => window.__app.game.floor === 18, null, { timeout: 15000 });
  await settled();
  check('one floor deeper the run counts depth 2', (await game(() => window.__app.game.progress.shaft.depth)) === 2);

  // the pause menu opens the leaderboard: one run, marked as this one
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-screen .board-btn', { timeout: 5000 });
  await page.click('.pause-screen .board-btn');
  await page.waitForSelector('.board-list .board');
  const rows = await page.$$eval('.board-list .board tr', (els) => els.map((e) => e.textContent ?? ''));
  check('the leaderboard holds the run at depth 2, marked', rows.length === 2 && (await page.$('.board-list tr.mine')) !== null && rows[1].includes('2'), rows.join(' | '));
  await page.screenshot({ path: 'shots/e2e-shaft-board.png' });
  await page.click('.board-list .ach-back');
  await page.waitForSelector('.pause-screen .resume');
  await page.click('.pause-screen .resume');

  // home: the leaderboard from the lift returns to the lift
  await game(() => window.__app.game.startHub('lift'));
  await settled();
  await lift(true);
  await page.locator('.dlg-opt', { hasText: 'Bestenliste' }).click();
  await page.waitForSelector('.board-list .board');
  check('the leaderboard opens from the lift and stops the game', await game(() => window.__app.paused === true));
  await page.click('.board-list .ach-back');
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 5000 });
  check('… and closes back to the lift', (await options()).some((o) => o.includes('Glutschächte')) && (await game(() => window.__app.paused === false)));
  // a new run starts from the top
  await page.locator('.dlg-opt', { hasText: 'Glutschächte (neuer Abstieg)' }).click();
  await page.waitForFunction(() => window.__app.game.floor === 17 && window.__app.game.progress.shaft.run === 2, null, { timeout: 15000 });
  check('setting off again starts a new run on the first shaft floor', true);
} catch (e) {
  check('shaft test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ shaft test passed' : '✗ shaft test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
