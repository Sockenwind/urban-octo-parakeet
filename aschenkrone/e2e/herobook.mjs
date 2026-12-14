// Hero book (T): talent points, learning a talent, locked tiers, setting a Glutrune, the game waits while it is open.
// Skills by level (locked slot, warning) and unlearning talents at the Chronicler.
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
const waitsWhile = () =>
  game(() => {
    const t = window.__app.game.time;
    return new Promise((r) => setTimeout(() => r(window.__app.game.time === t), 300));
  });

try {
  await page.goto(url + '?seed=7&floor=1&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);
  const locked = await page.$$eval('.skills .slot.locked', (els) => els.map((e) => e.textContent.trim()));
  check('at level 1 four skills are still locked', locked.length === 4 && locked[0].includes('Stufe 2'), locked.join(' | '));
  await game(() => {
    const g = window.__app.game;
    for (const e of g.enemies) {
      e.alive = false;
      e.deadT = 10;
    }
    g.hero.level = 5;
    g.recomputeStats();
  });
  await page.waitForTimeout(150);
  check('level 5: only Aschenschrei and Glutnova are locked', (await page.locator('.skills .slot.locked').count()) === 2);
  await page.keyboard.press('Digit2');
  await page.waitForTimeout(150);
  const warn = await page.$$eval('.msg.warn', (els) => els.map((e) => e.textContent));
  check('a locked skill says from which level', warn.some((t) => t.includes('ab Stufe 6')), warn.join(' | '));
  check('the HUD shows the free points', ((await page.textContent('.talent-badge')) ?? '').startsWith('4'));

  await page.keyboard.press('KeyT');
  await page.waitForSelector('.herobook', { state: 'visible' });
  check('T opens the hero book', ((await page.textContent('.tl-points')) ?? '').includes('4 freie Talentpunkte'));
  check('the game waits while it is open', await waitsWhile());
  await page.locator('.tl-node', { hasText: 'Wucht' }).click();
  check('choosing a talent shows what it does', ((await page.textContent('.tl-detail')) ?? '').includes('+6 % Waffenschaden'));
  const dmg0 = await game(() => window.__app.game.hero.stats.dmgPct);
  await page.locator('.tl-learn').click();
  await page.locator('.tl-learn').click();
  const after = await game(() => ({ r: window.__app.game.hero.talents.wucht, dmg: window.__app.game.hero.stats.dmgPct }));
  check('“Lernen” spends points and raises the damage', after.r === 2 && Math.abs(after.dmg - dmg0 - 0.12) < 1e-6, JSON.stringify(after));
  check('the detail shows now and next rank', ((await page.textContent('.tl-detail')) ?? '').includes('+12 %') && ((await page.textContent('.tl-detail')) ?? '').includes('+18 %'));
  await page.locator('.tl-node', { hasText: 'Raserei' }).click();
  check('a deeper tier waits for 3 points in the branch', (await page.locator('.tl-learn').isDisabled()) && ((await page.textContent('.tl-warn')) ?? '').includes('3 Punkten in Zorn'));
  await page.screenshot({ path: 'shots/e2e-herobook.png' });

  await game(() => {
    const h = window.__app.game.hero;
    h.runesFound.push('sog', 'feuerspur');
    h.runes.flammenwirbel = 'sog';
  });
  await page.locator('.hb-tab', { hasText: 'Glutrunen' }).click();
  check('the rune book lists all four skills', (await page.locator('.rn-skill').count()) === 4);
  check('the active rune is marked', ((await page.textContent('.rn-card.active')) ?? '').includes('Sog'));
  await page.locator('.rn-card', { hasText: 'Feuerspur' }).click();
  check('choosing a found rune sets it', (await game(() => window.__app.game.hero.runes.flammenwirbel)) === 'feuerspur');
  check('runes not found cannot be chosen', await page.locator('.rn-card', { hasText: 'Ascheschild' }).isDisabled());
  await page.screenshot({ path: 'shots/e2e-runes.png' });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.herobook', { state: 'hidden' });
  check('Esc closes the hero book and the game goes on', !(await waitsWhile()));
  await page.keyboard.press('KeyT');
  await page.waitForSelector('.herobook', { state: 'visible' });
  await page.keyboard.press('KeyT');
  await page.waitForSelector('.herobook', { state: 'hidden' });
  check('T closes it again', true);

  // the Chronicler gives the points back
  await game(() => {
    const g = window.__app.game;
    g.startHub('lift');
    g.hero.shards = 120;
    const o = g.objects.find((x) => x.npc === 'chronistin');
    g.hero.x = g.hero.px = o.x + 2;
    g.hero.y = g.hero.py = o.y + 2;
    g.setIntent({ kind: 'interact', objId: o.id });
  });
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  const reset = page.locator('.dlg-opt', { hasText: 'Talente neu verteilen (50 Splitter)' });
  check('the Chronicler offers to unlearn the talents', (await reset.count()) === 1);
  await reset.click();
  await page.locator('.dlg-opt', { hasText: 'Neu schreiben' }).click();
  await page.waitForSelector('.herobook', { state: 'visible' });
  const st = await game(() => ({ t: window.__app.game.hero.talents, s: window.__app.game.hero.shards }));
  check('… for shards, then the hero book opens', Object.keys(st.t).length === 0 && st.s === 70, JSON.stringify(st));
} catch (e) {
  check('hero book test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ hero book test passed' : '✗ hero book test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
