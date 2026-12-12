// Achievements in the browser (V7, guardrail L5): the list on the title screen and in the pause menu, the toast
// when one unlocks, storage in the profile (survives a reload, kept apart from the save game). Screenshots of the
// toast and the list go to shots/ (achievements-*.png).
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

/** number of achievements (data/achievements.ts) – keep in step when adding new ones */
const TOTAL = 35;

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const checks = [];
const check = (name, ok, info = '') => {
  checks.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' – ' + info : ''}`);
};
const game = (f, a) => page.evaluate(f, a);
const KEY = 'aschenkrone.achievements.v1';

try {
  // a normal start (no ?seed / ?debug): the profile is stored
  await page.goto(url + '?intro=0');
  await page.waitForSelector('.title-screen');
  const titleBtn = page.locator('.title-screen .ach-btn');
  check('the title screen offers the achievements', (await titleBtn.textContent())?.includes(`0/${TOTAL}`), await titleBtn.textContent());
  await titleBtn.click();
  await page.waitForSelector('.title-screen .ach-list');
  const rows = await page.locator('.ach-row').count();
  check('the list shows every achievement', rows === TOTAL, `${rows} rows`);
  const hidden = await page.locator('.ach-row[data-id="nichtHeute"] b').textContent();
  check('a hidden one keeps its secret', hidden === 'Verborgener Erfolg', hidden);
  const bar = await page.locator('.ach-row[data-id="aschenfeger"] .ach-right small').textContent();
  check('counted ones show their progress', bar === '0 / 500', bar);
  await page.locator('.ach-back').click();
  await page.waitForTimeout(200);
  check('“Zurück” closes the list and stays on the title', (await page.locator('.ach-list').count()) === 0 && (await game(() => window.__app.started)) === false);

  await page.click('.title-screen');
  await page.click('.class-card[data-cls="ritter"]');
  await page.waitForFunction(() => window.__app.started === true, null, { timeout: 30000 });
  await game(() => window.__app.game.startFloor(1));
  await page.waitForTimeout(300);
  await game(() => window.__app.game.debugKillAll());
  await page.waitForSelector('.ach-toast.show', { timeout: 5000 });
  const toast = await page.locator('.ach-toast').textContent();
  check('the first kill shows a toast', toast.includes('Erste Asche') && toast.includes('Erfolg freigeschaltet'), toast);
  await page.screenshot({ path: 'shots/achievements-toast.png' });
  const stored = await game((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
  check('… and it is stored in the profile at once', !!stored?.unlocked?.ersteAsche && stored.stats.kills >= 1, JSON.stringify(stored?.stats));

  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-menu', { state: 'visible' });
  const pauseBtn = page.locator('.pause-menu .ach-btn');
  check('the pause menu counts the achievements', (await pauseBtn.textContent())?.includes(`1/${TOTAL}`), await pauseBtn.textContent());
  await pauseBtn.click();
  await page.waitForSelector('.pause-screen .ach-list');
  const first = await page.locator('.ach-row').first().getAttribute('data-id');
  check('the newest unlocked one is on top', first === 'ersteAsche', first);
  check('… with its date', /am \d+\.\d+\.\d{4}/.test(await page.locator('.ach-row.done .ach-right').first().textContent()));
  await page.screenshot({ path: 'shots/achievements-list.png' });
  await page.locator('.ach-back').click();
  await page.waitForSelector('.pause-menu', { state: 'visible' });
  check('“Zurück” returns to the pause menu', true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('Esc resumes the game', (await game(() => window.__app.paused)) === false);

  // a new game keeps the profile
  await page.reload();
  await page.waitForSelector('.title-screen');
  const after = await page.locator('.title-screen .ach-btn').textContent();
  check('after a reload the profile is still there', after.includes(`1/${TOTAL}`), after);
} catch (e) {
  check('achievement test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ achievement test passed' : '✗ achievement test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
