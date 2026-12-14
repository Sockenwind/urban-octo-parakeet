// The settlement: talk via name labels, trade (buy, sell, potion), take the lift down and back up.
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

try {
  await page.goto(url + '?seed=7&floor=0&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);
  await page.waitForTimeout(400);
  check('starts in the settlement', (await page.textContent('.floor-label')) === 'Letzte Flamme');
  const names = await page.$$eval('.name-label span', (els) => els.map((e) => e.textContent));
  check('name labels for the figures and the lift', ['Mutter Hedda', 'Brann', 'Oswin', 'Die Chronistin', 'Förderkorb'].every((n) => names.includes(n)), names.join(', '));

  // walk over to Hedda's stall, click her name, then trade
  await game(() => {
    const g = window.__app.game;
    const o = g.objects.find((x) => x.npc === 'hedda');
    g.hero.x = g.hero.px = o.x + 3;
    g.hero.y = g.hero.py = o.y + 3;
  });
  await page.waitForTimeout(300);
  await page.locator('.name-label', { hasText: 'Mutter Hedda' }).click();
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  check('clicking a name starts the conversation', (await page.textContent('.dlg-name')) === 'Mutter Hedda');
  await page.screenshot({ path: 'shots/e2e-hub-talk.png' });
  await game(() => (window.__app.game.hero.shards = 400));
  await page.keyboard.press('Digit1');
  await page.waitForSelector('.shop', { state: 'visible' });
  check('"Handeln" opens wares and inventory', await page.isVisible('.inventory'));
  const bought = await game(() => {
    const g = window.__app.game;
    return { shards: g.hero.shards, items: g.hero.inventory.filter(Boolean).length };
  });
  await page.locator('.shop-item:not(.empty)').first().click();
  const afterBuy = await game(() => {
    const g = window.__app.game;
    return { shards: g.hero.shards, items: g.hero.inventory.filter(Boolean).length };
  });
  check('buying costs shards and adds the item', afterBuy.items === bought.items + 1 && afterBuy.shards < bought.shards, JSON.stringify(afterBuy));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/e2e-hub-shop.png' });
  // sell it again with a right-click in the inventory
  const idx = await game(() => window.__app.game.hero.inventory.findIndex(Boolean));
  await page.locator('.inventory .grid .cell').nth(idx).click({ button: 'right' });
  const afterSell = await game(() => {
    const g = window.__app.game;
    return { shards: g.hero.shards, items: g.hero.inventory.filter(Boolean).length };
  });
  check('right-click sells for shards', afterSell.items === afterBuy.items - 1 && afterSell.shards > afterBuy.shards, JSON.stringify(afterSell));
  await game(() => (window.__app.game.hero.potions = 0));
  await page.click('.shop-potion');
  check('potions can be bought', (await game(() => window.__app.game.hero.potions)) === 1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('Esc closes the trader', !(await page.isVisible('.shop')) && !(await page.isVisible('.inventory')));

  // lift down
  await game(() => {
    const g = window.__app.game;
    const o = g.objects.find((x) => x.kind === 'exit');
    g.hero.x = g.hero.px = o.x;
    g.hero.y = g.hero.py = o.y + 3.5;
  });
  await page.waitForTimeout(300);
  await page.locator('.name-label', { hasText: 'Förderkorb' }).click();
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  const opts = await page.$$eval('.dlg-opt', (els) => els.map((e) => e.textContent));
  check('the lift offers the reached floors', opts.some((o) => o.includes('Ebene 1')), opts.join(' | '));
  await page.keyboard.press('Digit1');
  await page.waitForFunction(() => window.__app.game.floor === 1 && window.__app.game.mode === 'play', null, { timeout: 15000 });
  check('the lift goes down to floor 1', true);

  // and back up from the end of the floor
  await page.waitForTimeout(1200);
  await game(() => {
    const g = window.__app.game;
    const exit = g.objects.find((o) => o.kind === 'exit');
    g.hero.x = g.hero.px = exit.x + 1.2;
    g.hero.y = g.hero.py = exit.y;
    g.setIntent({ kind: 'interact', objId: exit.id });
  });
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  const up = await page.locator('.dlg-opt', { hasText: 'Hinauf' }).count();
  check('the lift below offers the way up', up === 1);
  await page.locator('.dlg-opt', { hasText: 'Hinauf' }).click();
  await page.waitForFunction(() => window.__app.game.inHub && window.__app.game.mode === 'play', null, { timeout: 15000 });
  const descent = await game(() => window.__app.game.progress.descent);
  check('back in the settlement (new descent counted)', descent === 1, `descent ${descent}`);
} catch (e) {
  check('hub test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ hub test passed' : '✗ hub test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
