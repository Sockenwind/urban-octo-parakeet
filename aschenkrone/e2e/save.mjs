// Save games: play, reload, "Fortsetzen" restores hero, loot and progress (in the settlement); "Neues Spiel" asks first.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const checks = [];
const check = (name, ok, info = '') => {
  checks.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' – ' + info : ''}`);
};

await page.goto(url + '?intro=0');
await page.waitForSelector('.title-screen');
check('first start offers no "Fortsetzen"', !(await page.$('.continue-btn')));
await page.click('.title-screen');
await page.waitForSelector('.class-choice .class-card');
check('a new game asks for the class', (await page.locator('.class-card').count()) === 2);
await page.click('.class-card[data-cls="weberin"]');
await page.waitForFunction(() => window.__app.started === true);
check('a new game starts in the settlement', await page.evaluate(() => window.__app.game.inHub));
check('the chosen class plays', await page.evaluate(() => window.__app.game.hero.cls === 'weberin'));
const before = await page.evaluate(() => {
  const app = window.__app;
  const g = app.game;
  g.hero.level = 4;
  g.recomputeStats();
  g.debugLoot();
  g.hero.inventory[2] = g.drops[3].item;
  g.hero.shards = 77;
  g.startFloor(2); // autosaves on floor start
  return { level: g.hero.level, uid: g.hero.inventory[2].uid, shards: g.hero.shards, maxFloor: g.progress.maxFloor, seed: g.seed };
});

await page.reload();
await page.waitForSelector('.continue-btn');
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/screen-title-save.png' });
const summary = await page.textContent('.save-summary');
check('title shows the save', summary.includes('Stufe 4') && summary.includes('bis Ebene 2') && summary.includes('Lichtweberin'), summary);
await page.click('.continue-btn');
await page.waitForFunction(() => window.__app.started === true);
const after = await page.evaluate(() => {
  const g = window.__app.game;
  return { level: g.hero.level, uid: g.hero.inventory[2]?.uid, shards: g.hero.shards, maxFloor: g.progress.maxFloor, seed: g.seed };
});
check('"Fortsetzen" restores level, loot, shards, progress and world', JSON.stringify(after) === JSON.stringify(before), JSON.stringify(after));
check('"Fortsetzen" continues in the settlement', await page.evaluate(() => window.__app.game.inHub));

await page.reload();
await page.waitForSelector('.new-btn');
await page.click('.new-btn');
const stillTitle = await page.$('.title-screen');
const label = await page.textContent('.new-btn');
check('"Neues Spiel" asks for confirmation first', !!stillTitle && label.includes('Wirklich'), label);
await page.click('.new-btn');
await page.click('.class-card[data-cls="ritter"]');
await page.waitForFunction(() => window.__app.started === true);
const fresh = await page.evaluate(() => {
  const g = window.__app.game;
  return { cls: g.hero.cls, level: g.hero.level, floor: g.floor, items: g.hero.inventory.filter(Boolean).length, shards: g.hero.shards, maxFloor: g.progress.maxFloor };
});
check('new game starts fresh with the class chosen now', fresh.cls === 'ritter' && fresh.level === 1 && fresh.floor === 0 && fresh.items === 0 && fresh.shards === 0 && fresh.maxFloor === 1, JSON.stringify(fresh));

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ save test passed' : '✗ save test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
