// Renders deterministic screenshot scenes into ./shots for visual review.
// Usage: npm run shots [-- name1 name2 ...]; model-<enemy type> shows one figure from several sides.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const ALL = ['gallery', 'gallery2', 'gallery3', 'weapons', 'dungeon', 'combat', 'dark', 'skills', 'nova', 'loot', 'boss', 'hub', 'hub-forge', 'hub-shop', 'hub-talk', 'hub-lift', 'room-storage', 'room-camp', 'room-carts', 'room-chapel', 'room-grotto', 'room-pillars', 'room-ossuary', 'room-collapsed', 'room-nave', 'room-pews', 'room-tombs', 'room-glass', 'room-wax', 'cathedral', 'saint', 'room-obsidian', 'room-embers', 'room-ashfall', 'room-fallen', 'core', 'core-foes', 'extinct', 'crown', 'crown-end', 'crown-worn', 'shaft', 'shaft-lift', 'shaft-board', 'elite-armor', 'elite-burst', 'unique-wave', 'page', 'page-read', 'journal', 'herobook', 'herobook-runes', 'rune', 'unlock', 'forge', 'forge-offer', 'lamp', 'bench'];
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('-'));
// --docs additionally writes compact JPEGs for the README into docs/bilder
const docs = process.argv.includes('--docs');
// --lang=en renders the scenes in English, as shots/<name>-en.png
const lang = process.argv.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'de';
// --size=1920x1080 renders larger (store pages), as shots/<name>[-en]-1080.png
const size = process.argv.find((a) => a.startsWith('--size='))?.slice(7).split('x').map(Number) ?? null;
const [width, height] = size ?? [1280, 720];
if (docs) mkdirSync('docs/bilder', { recursive: true });
const names = wanted.length ? wanted : ALL;
const GALLERY = {
  gallery: '?scene=gallery&still=1',
  gallery2: '?scene=gallery&still=1&act=2',
  gallery3: '?scene=gallery&still=1&act=3',
  weapons: '?scene=gallery&weapons=1',
  'portrait-hero': '?scene=gallery&still=1&portrait=hero',
  'portrait-act1': '?scene=gallery&still=1&portrait=aschling,salzgraeber,kerzenmoench,schattenbrut',
  'portrait-boss': '?scene=gallery&still=1&portrait=grubenvogt,wachsheilige,erloschener',
  'portrait-extinct': '?scene=gallery&still=1&portrait=erloschener,hero&turn=0.6',
  'portrait-act2': '?scene=gallery&still=1&portrait=wachsgeweihter,glasengel,glockentraeger',
  'portrait-act3': '?scene=gallery&still=1&portrait=gefallener,leerenwandler,sonnenrest,hero',
  'portrait-npcs': '?scene=gallery&still=1&portrait=hedda,brann,oswin,chronistin',
};

mkdirSync('shots', { recursive: true });
const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const name of names) {
  const page = await browser.newPage({ locale: 'de-DE', viewport: { width, height }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const q = (GALLERY[name] ?? (name.startsWith('model-') ? `?scene=gallery&still=1&model=${name.slice(6)}` : `?shot=${name}`)) + `&lang=${lang}`;
  const file = (lang === 'de' ? name : `${name}-${lang}`) + (size ? `-${height}` : '');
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
