import type { Quality } from '../core/config';
import { T, lang, type Lang } from '../i18n';
import { langButtons } from './screens';
import type { Volumes } from '../audio/engine';

export interface PauseActions {
  volumes: Volumes;
  quality: Quality;
  setVolume: (k: keyof Volumes, v: number) => void;
  setQuality: (q: Quality) => void;
  /** a new language reloads the game (after saving) */
  setLang: (l: Lang) => void;
  resume: () => void;
  restart: () => void;
  /** "Erfolge (n/m)" */
  achievements: { label: string; open: () => void };
  /** the leaderboard of the Glutschächte, once there is one */
  board?: { label: string; open: () => void };
}

/** Content of the pause screen: volume sliders, quality, controls, buttons. */
export function buildPauseMenu(a: PauseActions): HTMLElement {
  const d = document.createElement('div');
  d.className = 'pause-menu';
  const slider = (k: keyof Volumes, label: string) => `
    <label class="row"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round(a.volumes[k] * 100)}" data-k="${k}"></label>`;
  d.innerHTML = `
    <div class="cols">
      <div class="col">
        ${slider('master', T.pause.master)}
        ${slider('sfx', T.pause.sfx)}
        ${slider('ambience', T.pause.ambience)}
        ${slider('music', T.pause.music)}
        <div class="row"><span>${T.pause.quality}</span>
          <span class="seg">
            <button data-q="low" class="${a.quality === 'low' ? 'on' : ''}">${T.pause.qualityLow}</button>
            <button data-q="high" class="${a.quality === 'high' ? 'on' : ''}">${T.pause.qualityHigh}</button>
          </span>
        </div>
        <div class="row"><span>${T.language.label}</span><span class="seg lang-seg">${langButtons()}</span></div>
      </div>
      <div class="col">
        <div class="ctl-title">${T.pause.controls}</div>
        <table class="ctl">${T.controls.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
      </div>
    </div>
    <div class="buttons"><button class="btn resume">${T.pause.resume}</button><button class="btn ach-btn">${a.achievements.label}</button>${a.board ? `<button class="btn board-btn">${a.board.label}</button>` : ''}<button class="btn restart">${T.pause.restart}</button></div>`;
  d.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) =>
    inp.addEventListener('input', () => a.setVolume(inp.dataset.k as keyof Volumes, Number(inp.value) / 100)),
  );
  d.querySelectorAll<HTMLButtonElement>('button[data-q]').forEach((b) =>
    b.addEventListener('click', () => {
      d.querySelectorAll('button[data-q]').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      a.setQuality(b.dataset.q as Quality);
    }),
  );
  d.querySelectorAll<HTMLButtonElement>('button[data-lang]').forEach((b) =>
    b.addEventListener('click', () => b.dataset.lang !== lang && a.setLang(b.dataset.lang as Lang)),
  );
  d.querySelector('.resume')!.addEventListener('click', () => a.resume());
  d.querySelector('.restart')!.addEventListener('click', () => a.restart());
  d.querySelector('.ach-btn')!.addEventListener('click', () => a.achievements.open());
  d.querySelector('.board-btn')?.addEventListener('click', () => a.board?.open());
  return d;
}
