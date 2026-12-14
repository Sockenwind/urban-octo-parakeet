// The language switch (V13): German by the browser's language, English from the title screen's buttons (the game
// reloads and remembers the choice), back to German from the pause menu in the middle of a game – the save game
// survives and the start gear is named in the language that is set.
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
const docLang = () => game(() => document.documentElement.lang);
const lit = () => page.locator('.title-lang button.on').textContent();

try {
  await page.goto(url + '?intro=0');
  await page.waitForSelector('.title-screen');
  check('a German browser starts in German', (await docLang()) === 'de' && (await lit()) === 'Deutsch', `${await docLang()}, ${await lit()}`);
  check('… the title speaks German', (await page.locator('.title-screen .pulse').textContent())?.includes('Klicke'), await page.locator('.title-screen .pulse').textContent());

  await Promise.all([page.waitForEvent('load'), page.click('.title-lang button[data-lang="en"]')]);
  await page.waitForSelector('.title-screen');
  check('“English” reloads the game in English', (await docLang()) === 'en' && (await lit()) === 'English', `${await docLang()}, ${await lit()}`);
  check('… the title speaks English', (await page.locator('.title-screen .pulse').textContent())?.includes('Click'), await page.locator('.title-screen .pulse').textContent());
  check('… the choice is remembered', (await game(() => localStorage.getItem('aschenkrone.lang'))) === 'en');
  check('… and the address stays clean', !page.url().includes('lang='), page.url());

  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true, null, { timeout: 30000 });
  await game(() => window.__app.game.startFloor(1));
  await page.waitForTimeout(400);
  const label = await page.locator('.floor-label').textContent();
  check('the HUD names the floor in English', /Floor 1/i.test(label ?? ''), label);
  const weapon = await game(() => window.__app.game.hero.equipment.weapon?.name);
  check('the start weapon has an English name', weapon === 'Rusty Short Sword', weapon);

  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-menu', { state: 'visible' });
  const seg = await page.evaluate(() => {
    const b = document.querySelector('.pause-menu .lang-seg')?.getBoundingClientRect();
    return b ? b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight : false;
  });
  check('the pause menu offers the languages, inside the window', seg);
  await Promise.all([page.waitForEvent('load'), page.click('.pause-menu .lang-seg button[data-lang="de"]')]);
  await page.waitForSelector('.title-screen .continue-btn');
  check('“Deutsch” in the pause menu reloads in German', (await docLang()) === 'de' && (await lit()) === 'Deutsch');
  check('… the game was saved first', (await game(() => JSON.parse(localStorage.getItem('aschenkrone.save') ?? 'null')?.floor)) === 1);
  await page.click('.title-screen .continue-btn');
  await page.waitForFunction(() => window.__app.started === true, null, { timeout: 30000 });
  const again = await game(() => window.__app.game.hero.equipment.weapon?.name);
  check('… and the same sword is German again', again === 'Rostiges Kurzschwert', again);
} catch (e) {
  check('language test ran through', false, String(e));
}

check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const ok = checks.every(Boolean);
console.log(ok ? '✓ language test passed' : '✗ language test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
