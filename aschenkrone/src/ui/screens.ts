import { T } from '../i18n/de';
import type { Game } from '../game/game';
import { RARITY_COLOR, hex } from '../art/palette';

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Full-screen overlays: title, death, victory, pause, floor transition. */
export class Screens {
  readonly el: HTMLDivElement;
  private current: HTMLElement | null = null;
  private fade: HTMLDivElement;
  kind: 'none' | 'title' | 'death' | 'victory' | 'pause' = 'none';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'screens';
    this.fade = document.createElement('div');
    this.fade.className = 'fade';
    this.el.appendChild(this.fade);
  }

  get blocking(): boolean {
    return this.kind !== 'none';
  }

  private show(kind: Screens['kind'], html: string): HTMLElement {
    this.hide();
    const d = document.createElement('div');
    d.className = `screen ${kind}-screen ui-block`;
    d.innerHTML = html;
    this.el.appendChild(d);
    requestAnimationFrame(() => d.classList.add('show'));
    this.current = d;
    this.kind = kind;
    return d;
  }

  hide(): void {
    this.current?.remove();
    this.current = null;
    this.kind = 'none';
  }

  /** onStart(wantsIntro): true when the "watch intro" button was used. */
  title(onStart: (wantsIntro: boolean) => void): void {
    const d = this.show(
      'title',
      `<div class="title-crown"></div>
       <h1>${T.title}</h1>
       <h2>${T.subtitle}</h2>
       <p class="pulse">${T.clickToStart}</p>
       <div class="controls-mini">${T.controls.slice(0, 6).map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join('')}</div>
       <button class="btn intro-btn">${T.intro.replay}</button>`,
    );
    let done = false;
    const go = (intro: boolean) => {
      if (done) return;
      done = true;
      this.hide();
      onStart(intro);
    };
    d.querySelector('.intro-btn')!.addEventListener('click', (e) => {
      e.stopPropagation();
      go(true);
    });
    d.addEventListener('click', () => go(false));
  }

  death(onRespawn: () => void): void {
    const d = this.show(
      'death',
      `<h1>${T.death.title}</h1><p>${T.death.text}</p><button class="btn">${T.death.button}</button>`,
    );
    d.querySelector('button')!.addEventListener('click', () => {
      this.hide();
      onRespawn();
    });
  }

  victory(g: Game, onNewRun: () => void): void {
    const best = g.stats.best;
    const bestHtml = best ? `<span style="color:${hex(RARITY_COLOR[best.rarity])}">${best.name}</span>` : '–';
    const d = this.show(
      'victory',
      `<h1>${T.victory.title}</h1><p>${T.victory.text}</p>
       <table class="stats">
         <tr><td>${T.victory.time}</td><td>${fmtTime(g.stats.time)}</td></tr>
         <tr><td>${T.victory.kills}</td><td>${g.stats.kills}</td></tr>
         <tr><td>${T.victory.level}</td><td>${g.hero.level}</td></tr>
         <tr><td>${T.victory.deaths}</td><td>${g.stats.deaths}</td></tr>
         <tr><td>${T.victory.best}</td><td>${bestHtml}</td></tr>
       </table>
       <button class="btn">${T.victory.button}</button>`,
    );
    d.querySelector('button')!.addEventListener('click', () => {
      this.hide();
      onNewRun();
    });
  }

  pause(content: HTMLElement): void {
    const d = this.show('pause', `<h1>${T.pause.title}</h1>`);
    d.appendChild(content);
  }

  /** Fade to black and back (floor transitions). */
  async transition(text: string, mid: () => void): Promise<void> {
    this.fade.textContent = text;
    this.fade.classList.add('on');
    await new Promise((r) => setTimeout(r, 900));
    mid();
    await new Promise((r) => setTimeout(r, 500));
    this.fade.classList.remove('on');
  }
}

export { fmtTime };
