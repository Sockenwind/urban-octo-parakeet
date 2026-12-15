// Renders the cover stills (src/app/cover.ts) for store pages: twice the size, then scaled down with ffmpeg.
//   node e2e/render-cover.mjs              → media/cover-<name>@2x.png (1260×1000) and media/cover-<name>.png (630×500)
//   options: --size 630x500 (the small size; the large one is twice that) --only whirl,nova
// Needs `npm run build` first and ffmpeg on the PATH.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : def;
};
const [w, h] = arg('size', '630x500').split('x').map(Number);
const only = arg('only', null)?.split(',') ?? null;

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'en-US', viewport: { width: w * 2, height: h * 2 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
mkdirSync('media', { recursive: true });

async function open(k) {
  await page.goto(`${url}?film=cover&cut=${k}&lang=en&intro=0`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__shotError);
  if (err) throw new Error(err);
  return page.evaluate(() => window.__film.cuts);
}

const cuts = await open(0);
for (let k = 0; k < cuts.length; k++) {
  const { name, frames } = cuts[k];
  if (only && !only.includes(name)) continue;
  if (k > 0) await open(k);
  for (let f = 0; f < frames; f++) await page.evaluate(() => window.__film.frame());
  const big = `media/cover-${name}@2x.png`;
  const small = `media/cover-${name}.png`;
  await page.screenshot({ path: big });
  const ff = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', big, '-vf', `scale=${w}:${h}:flags=lanczos`, small], { stdio: 'inherit' });
  console.log(ff.status === 0 ? `✓ ${small} (${w}×${h}), ${big}` : `✗ ffmpeg exited with ${ff.status}`);
}
if (errors.length) console.log('console errors:\n  ' + errors.slice(0, 8).join('\n  '));
await browser.close();
await close();
process.exit(errors.length ? 1 : 0);
