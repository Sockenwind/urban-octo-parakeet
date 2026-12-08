// Renders deterministic screenshot scenes into ./shots for visual review.
// Usage: npm run shots [-- name1 name2 ...]; model-<enemy type> shows one figure from several sides.
// --figures=probe renders the scenes with the sculpted probe figures (ENTSCHEIDUNGEN 67) into <name>-probe.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const ALL = ['gallery', 'gallery2', 'weapons', 'dungeon', 'combat', 'dark', 'skills', 'nova', 'loot', 'boss', 'hub', 'hub-forge', 'hub-shop', 'hub-talk', 'hub-lift', 'room-storage', 'room-camp', 'room-carts', 'room-chapel', 'room-grotto', 'room-pillars', 'room-ossuary', 'room-collapsed', 'room-nave', 'room-pews', 'room-tombs', 'room-glass', 'room-wax', 'cathedral', 'saint', 'page', 'page-read', 'journal', 'herobook', 'herobook-runes', 'rune', 'unlock', 'forge', 'forge-offer', 'lamp', 'bench'];
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('-'));
// --docs additionally writes compact JPEGs for the README into docs/bilder
const docs = process.argv.includes('--docs');
if (docs) mkdirSync('docs/bilder', { recursive: true });
const names = wanted.length ? wanted : ALL;
const figures = process.argv.find((a) => a.startsWith('--figures='))?.slice(10);
const GALLERY = {
  gallery: '?scene=gallery&still=1',
  gallery2: '?scene=gallery&still=1&act=2',
  weapons: '?scene=gallery&weapons=1',
  probe: '?scene=gallery&still=1&probe=1',
  'probe-far': '?scene=gallery&still=1&probe=1&far=1',
  'probe-hero': '?scene=gallery&still=1&probe=1&pair=hero',
  'probe-monk': '?scene=gallery&still=1&probe=1&pair=monk',
  'portrait-hero': '?scene=gallery&still=1&portrait=hero',
  'portrait-act1': '?scene=gallery&still=1&portrait=aschling,salzgraeber,kerzenmoench,schattenbrut',
  'portrait-boss': '?scene=gallery&still=1&portrait=grubenvogt,wachsheilige',
  'portrait-act2': '?scene=gallery&still=1&portrait=wachsgeweihter,glasengel,glockentraeger',
  'portrait-npcs': '?scene=gallery&still=1&portrait=hedda,brann,oswin,chronistin',
};

mkdirSync('shots', { recursive: true });
const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const name of names) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const q = (GALLERY[name] ?? (name.startsWith('model-') ? `?scene=gallery&still=1&model=${name.slice(6)}` : `?shot=${name}`)) + (figures ? `&figures=${figures}` : '');
  const file = figures ? `${name}-${figures}` : name;
  const t0 = Date.now();
  try {
    await page.goto(url + q);
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 180000 });
    const err = await page.evaluate(() => window.__shotError);
    if (err) throw new Error(err);
    await page.screenshot({ path: `shots/${file}.png` });
    if (docs) await page.screenshot({ path: `docs/bilder/${file}.jpg`, type: 'jpeg', quality: 82 });
    const info = await page.evaluate(() => window.__shotInfo ?? null);
    if (info) writeFileSync(`shots/${file}.json`, JSON.stringify(info, null, 2));
    console.log(`✓ ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)${info ? ' ' + JSON.stringify(info) : ''}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}: ${e.message}`);
  }
  if (errors.length) {
    console.log(`  console errors in ${name}:\n   ` + errors.slice(0, 5).join('\n   '));
    failed++;
  }
  await page.close();
}
await browser.close();
await close();
process.exit(failed ? 1 : 0);
