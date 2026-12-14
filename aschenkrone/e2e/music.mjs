// Music and ambience in the browser: every mood renders audibly without clipping, the music follows the place
// (settlement → mine), drums come in when enemies hunt the hero and fade after the fight, the music volume is a
// slider in the pause menu and is stored. `--samples` additionally writes listening samples to shots/ (MP3 via ffmpeg).
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { startServer } from './server.mjs';

const samples = process.argv.includes('--samples');
const { url, close } = await startServer();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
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
const state = () => game(() => window.__app.audio.musicState);

try {
  await page.goto(url + '?seed=7&intro=0');
  await page.waitForSelector('.title-screen');
  await page.click('.title-screen');
  await page.waitForFunction(() => window.__app.started === true && window.__app.audio.ready === true, null, { timeout: 30000 });

  const lv = await game(() => window.__app.audio.musicLevels(8));
  const fmt = Object.entries(lv)
    .map(([k, v]) => `${k} ${v.peak.toFixed(2)}/${v.rms.toFixed(3)}`)
    .join(' · ');
  check('every mood is audible and does not clip (peak/RMS)', Object.values(lv).every((v) => v.rms > 0.01 && v.peak < 0.99), fmt);
  check('combat is louder than the quiet mine', lv.combat.rms > lv.mine.rms * 1.2, `${lv.combat.rms.toFixed(3)} > ${lv.mine.rms.toFixed(3)}`);

  await page.waitForTimeout(500);
  let s = await state();
  check('in the settlement the music plays the settlement', s.on && s.place === 'hub', JSON.stringify(s));

  await game(() => window.__app.game.startFloor(2));
  await page.waitForTimeout(600);
  s = await state();
  check('down in the mine it changes to the mine', s.place === 'mine' && s.drums < 0.05, JSON.stringify(s));

  // four enemies hunt the hero
  await game(() => {
    const g = window.__app.game;
    g.god = true;
    const h = g.hero;
    g.enemies
      .filter((e) => e.alive && !e.boss)
      .slice(0, 4)
      .forEach((e, i) => {
        e.x = e.px = h.x + Math.cos(i * 1.6) * 3;
        e.y = e.py = h.y + Math.sin(i * 1.6) * 3;
        e.state = 'chase';
      });
  });
  await page.waitForTimeout(2500);
  s = await state();
  check('enemies hunting the hero bring in the drums', s.drums > 0.4, `drums ${s.drums.toFixed(2)}`);
  await game(() => window.__app.game.debugKillAll());
  await page.waitForTimeout(3500);
  const after = await state();
  check('after the fight the drums fade', after.drums < s.drums * 0.6, `drums ${after.drums.toFixed(2)}`);

  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-menu', { state: 'visible' });
  const slider = page.locator('.pause-menu input[data-k="music"]');
  check('the pause menu has a music slider', (await slider.count()) === 1);
  await slider.fill('25');
  const stored = await game(() => JSON.parse(localStorage.getItem('aschenkrone.volumes.v1') ?? '{}'));
  check('… and the music volume is stored', Math.abs(stored.music - 0.25) < 0.001, JSON.stringify(stored));
  s = await state();
  check('the music keeps playing in the pause menu', s.on, JSON.stringify(s));

  if (samples) {
    for (const [mood, secs] of [['hub', 45], ['mine', 45], ['combat', 30], ['boss', 30]]) {
      const b64 = await game(([m, t]) => window.__app.audio.sample(m, t), [mood, secs]);
      const wav = `shots/music-${mood}.wav`;
      writeFileSync(wav, Buffer.from(b64, 'base64'));
      try {
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '160k', wav.replace('.wav', '.mp3')]);
        console.log(`  sample ${wav.replace('.wav', '.mp3')}`);
      } catch {
        console.log(`  sample ${wav} (no ffmpeg for MP3)`);
      }
    }
  }
} catch (e) {
  check('music test ran through', false, String(e));
}

if (errors.length) console.log('console errors:\n  ' + errors.join('\n  '));
const ok = checks.every(Boolean) && !errors.length;
console.log(ok ? '✓ music test passed' : '✗ music test failed');
await browser.close();
await close();
process.exit(ok ? 0 : 1);
