import { RenderCore } from '../render/renderer';
import { Intro } from '../cutscene/intro';
import { renderIntroWav, scheduleIntroAudio } from '../cutscene/introAudio';
import { T } from '../i18n/de';
import { isClassId } from '../data/classes';

declare global {
  interface Window {
    __intro?: { duration: number; frame: (t: number) => void; audio: () => Promise<string> };
  }
}

/**
 * ?scene=intro           – watch the intro on its own (click to start, with sound)
 * ?scene=intro&capture=1 – deterministic frame-by-frame rendering for e2e/render-intro.mjs
 * &class=weberin         – with the Lichtweberin as the hero
 */
export function runIntroPage(canvas: HTMLCanvasElement): void {
  const params = new URLSearchParams(location.search);
  const capture = params.has('capture');
  const cls = params.get('class');
  const hero = { cls: isClassId(cls) ? cls : undefined };
  const core = new RenderCore(canvas, 'high', { preserve: capture });
  window.addEventListener('resize', () => core.resize());
  const ui = document.getElementById('ui')!;
  if (capture) {
    const intro = new Intro(core, ui, {}, { capture: true, ...hero });
    window.__intro = {
      duration: intro.duration,
      frame: (t: number) => {
        intro.seek(t);
        intro.render();
      },
      audio: async () => {
        const wav = await renderIntroWav(intro.duration);
        const bytes = new Uint8Array(wav);
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      },
    };
    window.__shotReady = true;
    return;
  }
  const start = document.createElement('div');
  start.className = 'screen title-screen ui-block show';
  start.innerHTML = `<h1>${T.title}</h1><p class="pulse">${T.clickToStart}</p>`;
  ui.appendChild(start);
  start.addEventListener('click', () => {
    start.remove();
    const intro = new Intro(core, ui, { onDone: () => location.reload() }, hero);
    const ctx = new AudioContext();
    const audio = scheduleIntroAudio(ctx, ctx.destination, ctx.currentTime + 0.05);
    const skip = () => {
      audio.stop();
      intro.finish();
    };
    intro.overlay.addEventListener('click', skip);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && skip());
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      intro.update(dt);
      if (!intro.done) {
        intro.render();
        requestAnimationFrame(loop);
      }
    };
    requestAnimationFrame(loop);
  });
}
