// Journal pages: pick one up in the mine, read it, look it up in the journal (J), hand it to the Chronicler.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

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
const game = (f) => page.evaluate(f);

try {
  await page.goto(url + '?seed=7&floor=2&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);
  const id = await game(() => {
    const g = window.__app.game;
    const o = g.objects.find((x) => x.kind === 'page');
    if (!o) return null;
    for (const e of g.enemies) {
      e.alive = false;
      e.deadT = 10;
    }
    g.hero.x = g.hero.px = o.x;
    g.hero.y = g.hero.py = o.y + 1.2;
    g.setIntent({ kind: 'interact', objId: o.id });
    return o.page;
  });
  check('a journal page lies on floor 2', id === 2, `page ${id}`);
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  check('picking it up shows the page for reading', (await page.textContent('.dlg-name')) === 'Tagebuchseite 3 von 12', await page.textContent('.dlg-title'));
  const paused = await game(() => {
    const t = window.__app.game.time;
    return new Promise((r) => setTimeout(() => r(window.__app.game.time === t), 300));
  });
  check('the game waits while reading', paused);
  await page.keyboard.press('Digit1');
  await page.waitForSelector('.dialog', { state: 'hidden' });
  check('the page is in the journal progress', await game(() => window.__app.game.progress.pages.includes(2)));

  await page.keyboard.press('KeyJ');
  await page.waitForSelector('.journal', { state: 'visible' });
  const rows = await page.$$eval('.jr-page:not(.missing)', (els) => els.map((e) => e.textContent));
  check('J opens the journal with the found page', rows.length === 1 && rows[0].includes('Stollen fünf'), rows.join(' | '));
  await page.locator('.jr-page:not(.missing)').first().click();
  check('choosing a page shows its text', (await page.textContent('.jr-read p'))?.startsWith('Heute ist Stollen fünf'));
  await page.screenshot({ path: 'shots/e2e-journal.png' });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.journal', { state: 'hidden' });
  check('Esc closes the journal', true);

  // back home: the Chronicler takes the page
  await game(() => window.__app.game.startHub('lift'));
  await page.waitForTimeout(300);
  const before = await game(() => {
    const g = window.__app.game;
    const o = g.objects.find((x) => x.npc === 'chronistin');
    g.hero.x = g.hero.px = o.x + 2;
    g.hero.y = g.hero.py = o.y + 2;
    g.setIntent({ kind: 'interact', objId: o.id });
    return { shards: g.hero.shards, xp: g.hero.xp, level: g.hero.level };
  });
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  const opts = await page.$$eval('.dlg-opt', (els) => els.map((e) => e.textContent));
  check('the Chronicler asks for the page', opts[0]?.includes('Tagebuchseite übergeben'), opts.join(' | '));
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(200);
  const after = await game(() => {
    const g = window.__app.game;
    return { shards: g.hero.shards, xp: g.hero.xp, level: g.hero.level, delivered: g.progress.delivered };
  });
  check('handing it in pays shards and experience', after.shards === before.shards + 40 && (after.xp > before.xp || after.level > before.level) && after.delivered.includes(2), JSON.stringify(after));
  const opts2 = await page.$$eval('.dlg-opt', (els) => els.map((e) => e.textContent));
  check('no second handing in', !opts2.some((t) => t.includes('übergeben')), opts2.join(' | '));
} catch (e) {
  check('journal test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ journal test passed' : '✗ journal test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
