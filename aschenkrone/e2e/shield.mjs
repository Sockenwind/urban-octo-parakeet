// Shields: the knight starts with one, a two-handed hammer puts it in the bag, a shield beside the hammer is refused,
// and the tooltips say so.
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
const hover = async (sel) => {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(150);
  return (await page.textContent('.tooltip')) ?? '';
};

try {
  await page.goto(url + '?seed=5&floor=2&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true && !window.__app.traveling);

  const start = await game(() => ({ shield: window.__app.game.hero.equipment.shield?.base, block: window.__app.game.hero.stats.block }));
  check('the knight starts with a wooden shield that blocks', start.shield === 'holzschild' && start.block > 0.1, JSON.stringify(start));

  // a two-handed hammer in the bag (made from the sword, so the page needs no item generator)
  await game(() => {
    const h = window.__app.game.hero;
    h.inventory[0] = { ...h.equipment.weapon, uid: 90001, base: 'zweihandhammer', name: 'Prüfhammer', dmgMin: 13, dmgMax: 19, rarity: 'common' };
  });
  await page.keyboard.press('KeyI');
  await page.waitForSelector('.inventory', { state: 'visible' });
  check('the inventory has a shield slot with the shield in it', (await page.$('.inventory .eq-shield img')) !== null);
  const tipHammer = await hover('.inventory .grid .cell[data-index="0"]');
  check('the hammer’s tooltip says it takes both hands', tipHammer.includes('Zweihändig'), tipHammer.slice(0, 120));
  check('… and its comparison counts the lost shield', tipHammer.includes('Blockchance'), tipHammer.slice(tipHammer.indexOf('Im Vergleich')));
  await page.screenshot({ path: 'shots/e2e-shield-tooltip.png' });

  await page.click('.inventory .grid .cell[data-index="0"]', { button: 'right' });
  await page.waitForTimeout(200);
  const after = await game(() => {
    const h = window.__app.game.hero;
    return { weapon: h.equipment.weapon?.base, shield: h.equipment.shield, bag: h.inventory.findIndex((it) => it?.slot === 'shield'), block: h.stats.block };
  });
  check('wielding the hammer puts the shield in the bag', after.weapon === 'zweihandhammer' && after.shield === null && after.bag >= 0 && after.block === 0, JSON.stringify(after));
  const tipShield = await hover(`.inventory .grid .cell[data-index="${after.bag}"]`);
  check('the shield’s tooltip says it won’t go beside the hammer', tipShield.includes('Nicht neben einer Zweihandwaffe'));
  await page.click(`.inventory .grid .cell[data-index="${after.bag}"]`, { button: 'right' });
  await page.waitForTimeout(200);
  const msg = (await page.textContent('.msg-layer')) ?? '';
  check('equipping it anyway is refused with a reason', msg.includes('Zweihandwaffe') && (await game(() => window.__app.game.hero.equipment.shield)) === null, msg.trim().slice(0, 80));
  await page.screenshot({ path: 'shots/e2e-shield-hammer.png' });

  // back to the sword: the shield fits again
  const sword = await game(() => window.__app.game.hero.inventory.findIndex((it) => it?.slot === 'weapon'));
  await page.click(`.inventory .grid .cell[data-index="${sword}"]`, { button: 'right' });
  const bag = await game(() => window.__app.game.hero.inventory.findIndex((it) => it?.slot === 'shield'));
  await page.click(`.inventory .grid .cell[data-index="${bag}"]`, { button: 'right' });
  await page.waitForTimeout(200);
  check('with the sword back, the shield goes on again', (await game(() => window.__app.game.hero.equipment.shield?.base)) === 'holzschild');

  await page.keyboard.press('KeyC');
  await page.waitForSelector('.charsheet', { state: 'visible' });
  const sheet = (await page.textContent('.charsheet')) ?? '';
  check('the character sheet shows the block chance', sheet.includes('Blockchance'));
  const bottom = await page.$eval('.charsheet', (el) => el.getBoundingClientRect().bottom);
  check('… and still fits 1280×800', bottom <= 800, `bottom ${Math.round(bottom)}`);
  await page.screenshot({ path: 'shots/e2e-shield-sheet.png' });
} catch (e) {
  check('shield test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ shield test passed' : '✗ shield test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
