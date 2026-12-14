// Measures the time from navigation until the title screen is visible and the first frame is rendered.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const times = [];
for (let i = 0; i < 3; i++) {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });
  const t0 = Date.now();
  await page.goto(url + `?seed=${i + 1}`);
  await page.waitForSelector('.title-screen');
  await page.waitForFunction(() => window.__app && window.__app.view.core.renderer.info.render.frame > 0);
  times.push(Date.now() - t0);
  if (i === 0) console.log('startup: ' + (await page.evaluate(() => window.__startup)));
  await page.close();
}
console.log(`incl. Playwright overhead: ${times.map((t) => (t / 1000).toFixed(2) + ' s').join(', ')} (software WebGL) – the in-page "ready" value above is the real load time`);
await browser.close();
await close();
