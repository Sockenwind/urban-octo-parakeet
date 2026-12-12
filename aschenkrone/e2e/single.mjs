// Checks the single-file build: opens dist-single/aschenkrone.html from disk, starts a game, no console errors.
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('file://' + resolve('dist-single/aschenkrone.html') + '?intro=0');
await page.waitForSelector('.title-screen', { timeout: 30000 });
await page.click('.title-screen');
// a stored profile asks for the class first
const card = await page.waitForSelector('.class-card', { timeout: 3000 }).catch(() => null);
if (card) await card.click();
await page.mouse.click(760, 300);
await page.waitForTimeout(2500);
const moved = await page.evaluate(() => {
  const h = window.__app.game.hero;
  return Math.hypot(h.x - window.__app.game.layout.start.x, h.y - window.__app.game.layout.start.y);
});
await page.screenshot({ path: 'shots/single.png' });
console.log(`hero moved ${moved.toFixed(1)} m · console errors: ${errors.length ? errors.join(' | ') : 'none'}`);
await browser.close();
process.exit(errors.length || moved < 0.5 ? 1 : 0);
