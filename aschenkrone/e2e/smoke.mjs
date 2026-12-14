// Smoke test: the game loads, starts, survives 10 s of simulated input without console errors,
// and the centre of the screen is not black.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
let ok = true;
try {
  await page.goto(url + '?seed=5&floor=1&intro=0');
  await page.waitForFunction(() => !!window.__app, null, { timeout: 60000 });
  const title = await page.$('.title-screen');
  if (title) await title.click();
  await page.waitForTimeout(500);
  const cx = 640;
  const cy = 360;
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < 10000) {
    const a = (i * 2.3) % (Math.PI * 2);
    const r = 120 + (i % 5) * 40;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.6;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.mouse.up();
    if (i % 4 === 1) await page.mouse.click(x, y, { button: 'right' });
    if (i % 6 === 2) await page.keyboard.press(['Digit1', 'Digit2', 'Digit3', 'Space', 'KeyQ'][i % 5]);
    i++;
  }
  const state = await page.evaluate(() => {
    const app = window.__app;
    return { px: app.sampleCenter(), hp: app.game.hero.hp, x: app.game.hero.x, y: app.game.hero.y, mode: app.game.mode };
  });
  await page.waitForFunction(() => window.__app.audio.ready === true, null, { timeout: 20000 });
  const peaks = await page.evaluate(() => window.__app.audio.peaks());
  const silent = Object.entries(peaks).filter(([, p]) => p < 0.01).map(([n]) => n);
  const clipped = Object.entries(peaks).filter(([, p]) => p > 1.0).map(([n]) => n);
  console.log(`audio: ${Object.keys(peaks).length} synthesized sounds, silent: ${silent.join(', ') || 'none'}, clipping: ${clipped.join(', ') || 'none'}`);
  if (silent.length) ok = false;
  // take the lift: stand next to it, use it and choose "deeper" – the next floor must load
  const floorBefore = await page.evaluate(() => {
    const g = window.__app.game;
    const exit = g.objects.find((o) => o.kind === 'exit');
    g.respawn();
    g.hero.x = g.hero.px = exit.x + 1.2;
    g.hero.y = g.hero.py = exit.y;
    g.setIntent({ kind: 'interact', objId: exit.id });
    return g.floor;
  });
  await page.waitForSelector('.dialog .dlg-opt', { state: 'visible', timeout: 15000 });
  await page.keyboard.press('Digit1');
  await page.waitForFunction((f) => window.__app.game.floor === f + 1 && window.__app.game.mode === 'play', floorBefore, { timeout: 15000 });
  console.log(`lift used: floor ${floorBefore} → ${floorBefore + 1}`);
  const lum = state.px[0] + state.px[1] + state.px[2];
  console.log(`centre pixel ${state.px.join(',')} · hero hp ${Math.round(state.hp)} · pos ${state.x.toFixed(1)},${state.y.toFixed(1)} · mode ${state.mode}`);
  if (lum < 12) {
    console.log('✗ centre of the screen is black');
    ok = false;
  }
} catch (e) {
  console.log('✗ ' + e.message);
  ok = false;
}
if (errors.length) {
  console.log('✗ console errors:\n  ' + errors.slice(0, 10).join('\n  '));
  ok = false;
}
await browser.close();
await close();
console.log(ok ? '✓ smoke test passed' : '✗ smoke test failed');
process.exit(ok ? 0 : 1);
