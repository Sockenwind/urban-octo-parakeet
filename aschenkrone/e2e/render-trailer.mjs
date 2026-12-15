// Renders the gameplay trailer (src/app/trailer.ts) frame by frame and encodes it with ffmpeg.
//   node e2e/render-trailer.mjs                    → media/aschenkrone-trailer.mp4 (1920×1080, 30 fps, English)
//   node e2e/render-trailer.mjs --every 15         → shots/trailer-<cut>-<frame>.jpg for review, no video
//   options: --lang de --width 1280 --height 720 --cuts 0,2 (with --every) --out <file>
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
const width = Number(arg('width', 1920));
const height = Number(arg('height', 1080));
const lang = arg('lang', 'en');
const out = arg('out', lang === 'en' ? 'media/aschenkrone-trailer.mp4' : `media/aschenkrone-trailer-${lang}.mp4`);
const every = Number(arg('every', 0));
const only = arg('cuts', null)?.split(',').map(Number) ?? null;
const FPS = 30;

const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ locale: 'en-US', viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

async function openCut(k) {
  await page.goto(`${url}?film=trailer&cut=${k}&lang=${lang}&intro=0`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.__shotError);
  if (err) throw new Error(err);
  return page.evaluate(() => window.__film.cuts);
}

const cuts = await openCut(0);
const seconds = cuts.reduce((s, c) => s + c.frames, 0) / FPS;
const t0 = Date.now();
let ff = null;
const video = out.replace(/\.\w+$/, '.video.mp4');
if (!every) {
  mkdirSync(dirname(out), { recursive: true });
  ff = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', video],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
} else mkdirSync('shots', { recursive: true });

const sounds = [];
let start = 0;
for (let k = 0; k < cuts.length; k++) {
  const { name, frames } = cuts[k];
  if (every && only && !only.includes(k)) {
    start += frames / FPS;
    continue;
  }
  if (k > 0) await openCut(k);
  for (let f = 0; f < frames; f++) {
    await page.evaluate(() => window.__film.frame());
    if (every) {
      if (f % every === 0 || f === frames - 1) await page.screenshot({ path: `shots/trailer-${k}-${String(f).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 85 });
      continue;
    }
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  for (const s of await page.evaluate(() => window.__film.sounds())) sounds.push({ ...s, t: s.t + start });
  start += frames / FPS;
  console.log(`✓ cut ${k} ${name}: ${frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

if (ff) {
  ff.stdin.end();
  const code = await new Promise((r) => ff.on('close', r));
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  // the music fades out under the title card (the last cut)
  const fadeFrom = seconds - cuts[cuts.length - 1].frames / FPS + 0.4;
  const b64 = await page.evaluate(([s, sec, fade]) => window.__film.mix(s, sec, fade), [sounds, seconds, fadeFrom]);
  const wav = out.replace(/\.\w+$/, '.wav');
  writeFileSync(wav, Buffer.from(b64, 'base64'));
  console.log(`♪ ${sounds.length} sounds mixed over the music (${seconds} s)`);
  const mux = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-c:v', 'copy', '-af', 'alimiter=limit=0.89:level=false',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out],
    { stdio: 'inherit' },
  );
  const muxed = await new Promise((r) => mux.on('close', r));
  rmSync(video, { force: true });
  rmSync(wav, { force: true });
  console.log(muxed === 0 ? `✓ ${out}` : `✗ ffmpeg exited with ${muxed}`);
}
if (errors.length) console.log('console errors:\n  ' + errors.slice(0, 8).join('\n  '));
await browser.close();
await close();
process.exit(errors.length ? 1 : 0);
