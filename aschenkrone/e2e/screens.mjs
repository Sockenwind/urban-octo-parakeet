// Ad-hoc captures of the menu screens (title, pause, death, victory = end of act 1) into ./shots.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });
await page.goto(url + '?seed=8&floor=1&intro=0');
await page.waitForFunction(() => !!window.__app);
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/screen-title.png' });
await page.click('.title-screen');
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/screen-pause.png' });
await page.click('.pause-menu .resume');
await page.evaluate(() => {
  const g = window.__app.game;
  g.hero.hp = 1;
  const e = g.spawnEnemy('salzgraeber', g.hero.x + 1, g.hero.y, 9);
  e.state = 'chase';
});
await page.waitForFunction(() => document.querySelector('.death-screen.show'), null, { timeout: 20000 });
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/screen-death.png' });
await page.click('.death-screen .btn');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const g = window.__app.game;
  g.mode = 'victory';
  g.stats.time = 3725;
  g.bus.emit('victory', { act: 1 });
});
await page.waitForSelector('.victory-screen.show');
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/screen-victory.png' });
console.log('✓ screens captured');
await browser.close();
await close();
