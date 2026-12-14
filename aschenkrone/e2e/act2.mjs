// Act 2: the pit warden's victory screen leads down to the cathedral, the wax saint's ends the act and leads on
// to the core, and the journal switches between the salt mines, the cathedral and the core.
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
const game = (f) => page.evaluate(f);
/** let the boss of this floor fall (the act ends a moment later) */
const endAct = () =>
  game(() => {
    const g = window.__app.game;
    g.god = true;
    g.victoryT = 0.05;
  });

try {
  await page.goto(url + '?seed=8&floor=6&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);

  await endAct();
  await page.waitForSelector('.victory-screen.show', { timeout: 15000 });
  const v1 = (await page.textContent('.victory-screen')) ?? '';
  check('the pit warden’s victory ends act 1', v1.includes('Akt 1'));
  check('… and offers the way down to the cathedral', (await page.$('.victory-screen .descend')) !== null, await page.textContent('.victory-screen .descend'));
  await page.click('.victory-screen .descend');
  await page.waitForFunction(() => window.__app.game.floor === 7 && window.__app.game.mode === 'play' && !window.__app.traveling, null, { timeout: 15000 });
  const p1 = await game(() => ({ floor: window.__app.game.floor, maxFloor: window.__app.game.progress.maxFloor, boss: window.__app.game.progress.bossKilled }));
  check('floor 7 is the cathedral’s porch', p1.floor === 7 && p1.maxFloor >= 7 && p1.boss, JSON.stringify(p1));
  await page.screenshot({ path: 'shots/e2e-act2-porch.png' });

  await game(() => window.__app.game.startFloor(12));
  await page.waitForTimeout(800);
  const saint = await game(() => window.__app.game.enemyById(window.__app.game.bossId)?.def.id);
  check('the wax saint waits on floor 12', saint === 'wachsheilige', saint);
  await endAct();
  await page.waitForSelector('.victory-screen.show', { timeout: 15000 });
  const v2 = (await page.textContent('.victory-screen')) ?? '';
  check('her fall ends act 2', v2.includes('Akt 2') && (await game(() => window.__app.game.progress.saintKilled)));
  check('… and offers the way down to the core', ((await page.textContent('.victory-screen .descend')) ?? '').includes('Kern'), await page.textContent('.victory-screen .descend'));
  await page.screenshot({ path: 'shots/e2e-act2-victory.png' });
  await page.click('.victory-screen .home');
  // the fade back in has to end before keys count again
  await page.waitForFunction(() => window.__app.game.inHub && window.__app.game.mode === 'play' && !window.__app.traveling, null, { timeout: 15000 });

  await game(() => {
    const g = window.__app.game;
    g.progress.pages = [0, 1, 12, 13, 14];
  });
  await page.keyboard.press('KeyJ');
  await page.waitForSelector('.journal', { state: 'visible' });
  const tabs = await page.$$eval('.journal .jr-act', (b) => b.map((x) => x.textContent));
  check('the journal offers all three acts', tabs.length === 3, tabs.join(' | '));
  const rows3 = await page.$$eval('.journal .jr-page', (b) => b.map((x) => x.textContent));
  const heads3 = (await page.$$eval('.journal h4', (h) => h.map((x) => x.textContent))).join(' | ');
  check('in the settlement after act 2 it opens on the core, none of its pages found yet', rows3.length === 8 && heads3.includes('Seiten (0/8)'), heads3);
  await page.click('.journal .jr-act[data-act="2"]');
  const rows = await page.$$eval('.journal .jr-page', (b) => b.map((x) => x.textContent));
  check('the second tab shows the cathedral', rows.length === 12 && rows[0].includes('Agnes'), rows[0]);
  const heads = (await page.$$eval('.journal h4', (h) => h.map((x) => x.textContent))).join(' | ');
  check('… counting the cathedral’s pages', heads.includes('Seiten (3/12)'), heads);
  await page.click('.journal .jr-act[data-act="1"]');
  const rows1 = await page.$$eval('.journal .jr-page', (b) => b.map((x) => x.textContent));
  check('the first tab shows Jost’s pages', rows1[0].includes('Jost'), rows1[0]);
  const box = await page.$eval('.journal', (el) => el.getBoundingClientRect().bottom);
  check('the journal fits 1280×800', box <= 800, `bottom ${Math.round(box)}`);
  await page.screenshot({ path: 'shots/e2e-act2-journal.png' });
} catch (e) {
  check('act 2 test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ act 2 test passed' : '✗ act 2 test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
