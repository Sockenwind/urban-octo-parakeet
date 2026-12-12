import { T } from '../i18n/de';
import type { Game } from '../game/game';
import { RARITY_COLOR, hex } from '../art/palette';
import { CLASS_IDS, type ClassId } from '../data/classes';

type TitleChoice = 'start' | 'continue' | 'new' | 'intro';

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

  /**
   * Title screen. Without a save a click anywhere starts; with a save there are
   * "continue" (also a click anywhere) and "new game" (asks once for confirmation).
   * A new game first asks for the class (`chooseClass`; test starts skip it).
   */
  title(
    opts: {
      summary?: string;
      achievements?: { label: string; list: (onBack: () => void) => HTMLElement };
      chooseClass?: boolean;
      /** a picture of each class for the choice (data URL) */
      portrait?: (cls: ClassId) => string;
    },
    onStart: (choice: TitleChoice, cls?: ClassId) => void,
  ): void {
    const hasSave = !!opts.summary;
    const d = this.show(
      'title',
      `<div class="title-crown"></div>
       <h1>${T.title}</h1>
       ${
         hasSave
           ? `<div class="title-menu">
                <button class="btn continue-btn">${T.titleMenu.continue}</button>
                <div class="save-summary">${opts.summary}</div>
                <button class="btn new-btn">${T.titleMenu.newGame}</button>
              </div>`
           : `<p class="pulse">${T.clickToStart}</p>`
       }
       <div class="controls-mini">${T.controls.slice(0, 6).map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join('')}</div>
       <div class="title-extra">
         <button class="btn intro-btn">${T.intro.replay}</button>
         ${opts.achievements ? `<button class="btn ach-btn">${opts.achievements.label}</button>` : ''}
       </div>`,
    );
    let done = false;
    let choosing = false;
    const go = (choice: TitleChoice, cls?: ClassId) => {
      if (done) return;
      done = true;
      this.hide();
      onStart(choice, cls);
    };
    /** A new game: ask for the class first (unless this start skips it). */
    const fresh = (choice: TitleChoice) => {
      if (!opts.chooseClass) return go(choice);
      if (choosing) return;
      choosing = true;
      d.classList.add('choosing');
      const box = document.createElement('div');
      box.className = 'class-choice';
      const card = (c: ClassId) => {
        const C = T.classes[c];
        const art = opts.portrait ? `<img class="class-art" src="${opts.portrait(c)}" alt="">` : '';
        return `<button class="class-card c-${c}" data-cls="${c}">${art}<b>${C.name}</b><small>${C.role}</small><p>${C.line}</p></button>`;
      };
      box.innerHTML = `<h2>${T.classChoice.title}</h2><div class="class-cards">${CLASS_IDS.map(card).join('')}</div><button class="btn class-back">${T.classChoice.back}</button>`;
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        const t = e.target as HTMLElement;
        const c = t.closest<HTMLElement>('[data-cls]')?.dataset.cls as ClassId | undefined;
        if (c) return go(choice, c);
        if (t.closest('.class-back')) {
          box.remove();
          d.classList.remove('choosing');
          choosing = false;
        }
      });
      d.appendChild(box);
    };
    const btn = (sel: string, f: (b: HTMLButtonElement) => void) => {
      const b = d.querySelector<HTMLButtonElement>(sel);
      b?.addEventListener('click', (e) => {
        e.stopPropagation();
        f(b);
      });
    };
    btn('.intro-btn', () => (hasSave ? go('intro') : fresh('intro')));
    btn('.ach-btn', () => {
      if (!opts.achievements || d.querySelector('.ach-list')) return;
      const list = opts.achievements.list(() => list.remove());
      d.appendChild(list);
    });
    btn('.continue-btn', () => go('continue'));
    let confirm = false;
    btn('.new-btn', (b) => {
      if (confirm) return fresh('new');
      confirm = true;
      b.textContent = T.titleMenu.confirmNew;
      b.classList.add('warn');
    });
    d.addEventListener('click', () => {
      if (d.querySelector('.ach-list') || choosing) return;
      if (hasSave) go('continue');
      else fresh('start');
    });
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

  /** End of an act: the run's numbers; after act 1 the way on down to the cathedral. */
  victory(g: Game, act: 1 | 2, go: { home: () => void; descend: () => void }, achievements?: string): void {
    const V = T.victory;
    const best = g.stats.best;
    const bestHtml = best ? `<span style="color:${hex(RARITY_COLOR[best.rarity])}">${best.name}</span>` : '–';
    const d = this.show(
      'victory',
      `<h1>${act === 1 ? V.title : V.title2}</h1><p>${act === 1 ? V.text : V.text2}</p>
       <table class="stats">
         <tr><td>${T.victory.time}</td><td>${fmtTime(g.stats.time)}</td></tr>
         <tr><td>${T.victory.kills}</td><td>${g.stats.kills}</td></tr>
         <tr><td>${T.victory.level}</td><td>${g.hero.level}</td></tr>
         <tr><td>${T.victory.deaths}</td><td>${g.stats.deaths}</td></tr>
         <tr><td>${T.victory.best}</td><td>${bestHtml}</td></tr>
         ${achievements ? `<tr><td>${T.victory.achievements}</td><td>${achievements}</td></tr>` : ''}
       </table>
       <div class="act-end"><b>${act === 1 ? V.actEnd : V.actEnd2}</b><span>${act === 1 ? V.actNext : V.actNext2}</span></div>
       <div class="victory-buttons">${act === 1 ? `<button class="btn descend">${V.descend}</button>` : ''}<button class="btn home">${V.button}</button></div>`,
    );
    const bind = (sel: string, f: () => void) =>
      d.querySelector(sel)?.addEventListener('click', () => {
        this.hide();
        f();
      });
    bind('.descend', go.descend);
    bind('.home', go.home);
  }

  pause(content: HTMLElement, title: string = T.pause.title): void {
    const d = this.show('pause', `<h1>${title}</h1>`);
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
