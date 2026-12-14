// Brann's forge and Oswin's fittings in the browser: open from the conversation, put an item on the anvil
// (right-click), reforge with the choice of offers, salvage, set a fitting; the windows close when walking away.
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
const talkTo = (npc) =>
  game((npc) => {
    const g = window.__app.game;
    const o = g.objects.find((x) => x.npc === npc);
    g.hero.x = g.hero.px = o.x + 2;
    g.hero.y = g.hero.py = o.y + 2;
    g.setIntent({ kind: 'interact', objId: o.id });
  }, npc);

try {
  await page.goto(url + '?seed=7&floor=1&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true);
  await game(() => {
    const g = window.__app.game;
    g.startHub('lift');
    g.hero.shards = 500;
    g.hero.materials = { asche: 1, kerne: 1 };
    g.progress.maxFloor = 2;
    // three items to work with: a rare ring (to reforge), a magic and a common item (to salvage)
    const inv = g.hero.inventory;
    inv[0] = { uid: 900001, base: 'silberring', slot: 'ring', rarity: 'rare', ilvl: 7, name: 'Prüfring', seed: 5, affixes: [{ id: 'gluehend', value: 9, tier: 3 }, { id: 'sparsam', value: 12, tier: 3 }, { id: 'falke', value: 8, tier: 3 }] };
    inv[1] = { uid: 900002, base: 'grubenhelm', slot: 'helm', rarity: 'magic', ilvl: 5, name: 'Gehärteter Grubenhelm', seed: 6, armor: 8, affixes: [{ id: 'gehaertet', value: 25, tier: 2 }] };
    inv[2] = { uid: 900003, base: 'lederstiefel', slot: 'boots', rarity: 'common', ilvl: 4, name: 'Lederstiefel', seed: 7, armor: 5, affixes: [] };
  });
  const uid = 900001;

  await talkTo('brann');
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  await page.locator('.dlg-opt', { hasText: 'Zur Esse' }).click();
  await page.waitForSelector('.forge', { state: 'visible' });
  check('Brann opens the forge next to the inventory', await page.locator('.inventory').isVisible());
  const idx = await game((uid) => window.__app.game.hero.inventory.findIndex((it) => it?.uid === uid), uid);
  await page.locator(`.inventory .cell.inv[data-index="${idx}"]`).click({ button: 'right' });
  const name = await game((uid) => window.__app.game.hero.inventory.find((it) => it?.uid === uid).name, uid);
  check('right-click puts the item on the anvil', ((await page.textContent('.forge .cr-item')) ?? '').includes(name), name);
  check('no affix chosen: the button waits', await page.locator('.forge [data-act="reforge"]').isDisabled());
  await page.locator('.forge .cr-affix').nth(1).click();
  check('Glutkerne and Asche are counted: too few Asche, the button stays off', await page.locator('.forge [data-act="reforge"]').isDisabled());
  await game(() => (window.__app.game.hero.materials = { asche: 20, kerne: 3 }));
  await page.waitForTimeout(100);
  await page.locator('.forge [data-act="reforge"]').click();
  await page.waitForSelector('.forge .cr-affix.offer');
  check('a reforge offers two new affixes and the old one', (await page.locator('.forge .cr-affix.offer').count()) === 2 && (await page.locator('.forge .cr-affix.keep').count()) === 1);
  const st = await game(() => ({ s: window.__app.game.hero.shards, m: window.__app.game.hero.materials }));
  check('… and was paid for', st.s < 500 && st.m.kerne === 2, JSON.stringify(st));
  const offer = await page.locator('.forge .cr-affix.offer').first().textContent();
  await page.locator('.forge .cr-affix.offer').first().click();
  const after = await game((uid) => window.__app.game.hero.inventory.find((it) => it?.uid === uid), uid);
  check('taking an offer changes the affix and fixes it', after.forged === 1 && ((await page.textContent('.forge .cr-affix.fixed')) ?? '').includes(offer.trim().slice(0, 6)), offer);
  check('other affixes cannot be reforged any more', await page.locator('.forge .cr-affix').nth(0).isDisabled());
  await page.screenshot({ path: 'shots/e2e-forge.png' });

  const bulk = await page.locator('.forge [data-act="bulk"]').textContent();
  const asche0 = await game(() => window.__app.game.hero.materials.asche);
  await page.locator('.forge [data-act="bulk"]').click();
  const asche1 = await game(() => window.__app.game.hero.materials.asche);
  check('salvaging common and magic items gives Asche, no shards', asche1 > asche0 && (await game(() => window.__app.game.hero.inventory.some((it) => it && (it.rarity === 'common' || it.rarity === 'magic')))) === false, bulk);
  await page.locator('.forge [data-act="salvage"]').click();
  check('the rare ring on the anvil can be salvaged too', (await game((uid) => window.__app.game.hero.inventory.some((it) => it?.uid === uid), uid)) === false);

  // Oswin
  await talkTo('oswin');
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  await page.locator('.dlg-opt', { hasText: 'Laterne fassen' }).click();
  await page.waitForSelector('.lamp', { state: 'visible' });
  check('Oswin offers six fittings, deeper ones locked', (await page.locator('.lp-card').count()) === 6 && (await page.locator('.lp-card.locked').count()) === 3);
  const light0 = await game(() => window.__app.game.hero.stats.lightBonus);
  await page.locator('.lp-card', { hasText: 'Weite Linse' }).click();
  const fit = await game(() => ({ f: window.__app.game.hero.equipment.lantern.fitting, l: window.__app.game.hero.stats.lightBonus }));
  check('choosing a fitting sets it in the worn lantern', fit.f === 'weiteLinse' && fit.l === light0 + 2, JSON.stringify(fit));
  check('it is marked as set', ((await page.textContent('.lp-card.active')) ?? '').includes('Weite Linse'));
  await page.screenshot({ path: 'shots/e2e-lamp.png' });
  await game(() => {
    const h = window.__app.game.hero;
    h.x = h.px = h.x + 8;
  });
  await page.waitForSelector('.lamp', { state: 'hidden' });
  check('walking away closes the workbench and the inventory', !(await page.locator('.inventory').isVisible()));
} catch (e) {
  check('forge test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ forge test passed' : '✗ forge test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
