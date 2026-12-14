// The intro plays on the first start, can be skipped, and the game starts afterwards.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url + '?seed=4');
await page.waitForSelector('.title-screen');
await page.click('.title-screen');
await page.waitForSelector('.intro', { timeout: 10000 });
await page.waitForTimeout(2500);
const during = await page.evaluate(() => ({ t: window.__app.intro?.time ?? -1, started: window.__app.started, cinematic: document.getElementById('ui').classList.contains('cinematic') }));
await page.keyboard.press('Escape');
await page.waitForFunction(() => window.__app.started === true && !document.querySelector('.intro'), null, { timeout: 10000 });
const seen = await page.evaluate(() => localStorage.getItem('aschenkrone.introSeen'));
// second visit: no intro unless requested
await page.reload();
await page.waitForSelector('.title-screen');
await page.click('.title-screen', { position: { x: 100, y: 100 } });
await page.waitForFunction(() => window.__app.started === true, null, { timeout: 10000 });
const secondIntro = await page.evaluate(() => !!document.querySelector('.intro'));
const ok = during.t > 0.5 && !during.started && during.cinematic && seen === '1' && !secondIntro && !errors.length;
console.log(`intro running ${during.t.toFixed(1)} s, game paused: ${!during.started}, HUD hidden: ${during.cinematic}, skipped → game started, remembered: ${seen}, second start without intro: ${!secondIntro}`);
if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
console.log(ok ? '✓ intro test passed' : '✗ intro test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
