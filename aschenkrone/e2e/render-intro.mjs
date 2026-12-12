// Renders the intro cutscene frame by frame (deterministic) and encodes it with ffmpeg.
//   node e2e/render-intro.mjs                       → media/aschenkrone-intro.mp4 (1280×720, 30 fps, AAC)
//   node e2e/render-intro.mjs --stills 2,12,20      → shots/intro-<t>.jpg for review
//   options: --fps 30 --width 1280 --height 720 --out <file> --class weberin (the Lichtweberin as the hero)
// Needs `npm run build` first and ffmpeg (with libx264) on the PATH for the video.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : def;
};
const fps = Number(arg('fps', 30));
const width = Number(arg('width', 1280));
const height = Number(arg('height', 720));
const out = arg('out', 'media/aschenkrone-intro.mp4');
const stills = arg('stills', null);
const cls = arg('class', null);

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url + '?scene=intro&capture=1' + (cls ? '&class=' + cls : ''));
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
const duration = await page.evaluate(() => window.__intro.duration);

if (stills) {
  mkdirSync('shots', { recursive: true });
  const times = stills.split(',').map(Number).sort((a, b) => a - b);
  for (const t of times) {
    await page.evaluate((t) => window.__intro.frame(t), t);
    await page.screenshot({ path: `shots/intro-${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 88 });
    console.log(`✓ still at ${t} s`);
  }
} else {
  mkdirSync(dirname(out), { recursive: true });
  const wavPath = out.replace(/\.\w+$/, '.wav');
  const b64 = await page.evaluate(() => window.__intro.audio());
  writeFileSync(wavPath, Buffer.from(b64, 'base64'));
  console.log(`♪ soundtrack rendered (${duration} s)`);
  const ff = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-i', wavPath,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      '-af', 'alimiter=limit=0.89:level=false', '-c:a', 'aac', '-b:a', '160k', '-shortest', out],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const frames = Math.round(duration * fps);
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => window.__intro.frame(t), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % (fps * 5) === 0) console.log(`  frame ${i}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  const code = await new Promise((r) => ff.on('close', r));
  rmSync(wavPath, { force: true });
  console.log(code === 0 ? `✓ ${out}` : `✗ ffmpeg exited with ${code}`);
}
if (errors.length) console.log('console errors:\n  ' + errors.slice(0, 8).join('\n  '));
await browser.close();
await close();
process.exit(errors.length ? 1 : 0);
