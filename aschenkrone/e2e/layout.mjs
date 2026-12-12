// Small windows (guardrail L3 and the artifact panel / phones): the headlines of the title screen and of the
// intro, and the title buttons, lie fully inside the window – nothing is cut off.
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
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(url + '?intro=1');
    await page.waitForSelector('.title-screen');
    await page.waitForTimeout(900);
    for (const sel of ['.title-screen h1', '.title-screen .intro-btn', '.title-screen .ach-btn']) {
      const r = await inside(page, sel);
      check(`${w}×${h}: ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    await page.click('.title-screen');
    // a new game first asks for the class
    await page.waitForSelector('.class-choice .class-card');
    await page.waitForTimeout(200);
    for (const sel of ['.class-choice h2', '.class-card.c-ritter', '.class-card.c-weberin', '.class-back']) {
      const r = await inside(page, sel);
      check(`${w}×${h}: ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    const small = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.class-choice *')].filter((e) => e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))));
    check(`${w}×${h}: class texts at least 12px`, small >= 12, `${small}px`);
    if (w === 1280) await page.screenshot({ path: 'shots/screen-class-choice.png' });
    await page.click('.class-card[data-cls="weberin"]');
    await page.waitForSelector('.intro .ititle h1', { state: 'attached', timeout: 20000 });
    for (const sel of ['.intro .ititle h1']) {
      const r = await inside(page, sel);
      check(`${w}×${h}: ${sel} fits`, r === true, r === true ? '' : String(r));
    }
    await page.close();
  }
} catch (e) {
  check('layout test ran through', false, String(e));
}

const ok = checks.every(Boolean);
console.log(ok ? '✓ layout test passed' : '✗ layout test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
