// Regression test: Q must drink a potion no matter where the mouse is (world, HUD, loot label, inventory).
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });
await page.goto(url + '?seed=3&floor=1&intro=0');
await page.waitForFunction(() => !!window.__app);
await page.click('.title-screen');
await page.waitForTimeout(400);
const spots = {
  world: [900, 250],
  'HUD (Blutphiole)': await page.evaluate(() => {
    const r = document.querySelector('.orb.life').getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  }),
  'HUD (Fertigkeitsleiste)': await page.evaluate(() => {
    const r = document.querySelector('.skills').getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  }),
};
let failed = 0;
for (const [name, [x, y]] of Object.entries(spots)) {
  await page.mouse.move(x, y);
  const before = await page.evaluate(() => {
    const h = window.__app.game.hero;
    h.hp = h.stats.maxHp * 0.4;
    h.potions = 3;
    h.potionCd = 0;
    return h.hp;
  });
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ hp: window.__app.game.hero.hp, potions: window.__app.game.hero.potions }));
  const ok = after.potions === 2 && after.hp > before;
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} Q mit Maus über ${name}: Tränke 3 → ${after.potions}, Leben ${Math.round(before)} → ${Math.round(after.hp)}`);
}
await browser.close();
await close();
process.exit(failed ? 1 : 0);
