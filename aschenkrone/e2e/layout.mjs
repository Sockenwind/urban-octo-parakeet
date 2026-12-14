// Small windows (guardrail L3 and the artifact panel / phones): the headlines of the title screen and of the
// intro, the title buttons, the crown's choice at the end of act 3 and the windows of the Glutschächte lie fully inside
// the window – nothing is cut off.
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const checks = [];
const check = (name, ok, info = '') => {
  checks.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' – ' + info : ''}`);
};
// is the element (its text, not just its box) inside the window?
const inside = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return 'missing';
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    // a few pixels of air at the sides: glyphs and their glow reach a little beyond the text box
    const ok = b.left >= 4 && b.right <= innerWidth - 4 && b.top >= 0 && b.bottom <= innerHeight;
    return ok ? true : `${Math.round(b.left)}…${Math.round(b.right)} × ${Math.round(b.top)}…${Math.round(b.bottom)} in ${innerWidth}×${innerHeight}`;
  }, sel);

try {
  for (const [w, h] of [[390, 844], [844, 390], [1280, 800]]) {
    const page = await browser.newPage({ locale: 'de-DE', viewport: { width: w, height: h } });
    await page.goto(url + '?intro=1');
    await page.waitForSelector('.title-screen');
    await page.waitForTimeout(900);
    for (const sel of ['.title-screen h1', '.title-screen .intro-btn', '.title-screen .ach-btn']) {
      const r = await inside(page, sel);
      check(`${w}×${h}: ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    await page.click('.title-screen');
    await page.waitForSelector('.intro .ititle h1', { state: 'attached', timeout: 20000 });
    for (const sel of ['.intro .ititle h1']) {
      const r = await inside(page, sel);
      check(`${w}×${h}: ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    await page.close();
    // the end of act 3: the crown's headline and both choices (the scene kills the Extinguished and waits)
    const end = await browser.newPage({ locale: 'de-DE', viewport: { width: w, height: h } });
    await end.goto(url + '?shot=crown');
    await end.waitForFunction(() => window.__shotReady === true, null, { timeout: 180000 });
    for (const sel of ['.victory-screen h1', '.crown-choice .wear', '.crown-choice .break']) {
      const r = await inside(end, sel);
      check(`${w}×${h}: crown ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    await end.close();
    // the Glutschächte: the lift's answers, the leaderboard and the tracker with clock and modifiers
    for (const [shot, sels] of [
      ['shaft-lift', ['.dialog .dlg-opt:last-child', '.dialog .dlg-text']],
      ['shaft-board', ['.board-list .board tr:last-child', '.board-list .ach-back', '.pause-screen h1']],
      ['shaft', ['.shaft-track', '.floor-label']],
    ]) {
      const p = await browser.newPage({ locale: 'de-DE', viewport: { width: w, height: h } });
      await p.goto(url + '?shot=' + shot);
      await p.waitForFunction(() => window.__shotReady === true, null, { timeout: 180000 });
      for (const sel of sels) {
        const r = await inside(p, sel);
        check(`${w}×${h}: ${shot} ${sel} fits`, r === true, r === true ? '' : String(r));
      }
      await p.close();
    }
  }
} catch (e) {
  check('layout test ran through', false, String(e));
}

const ok = checks.every(Boolean);
console.log(ok ? '✓ layout test passed' : '✗ layout test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
