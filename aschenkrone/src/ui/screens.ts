import { LANGS, T, lang, type Lang } from '../i18n';
import type { Ending, Game } from '../game/game';
import { nextAct, type Act } from '../data/floors';
import { RARITY_COLOR, hex } from '../art/palette';

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** One button per language, each named in its own language; the current one is lit. */
export function langButtons(): string {
  return LANGS.map((l) => `<button data-lang="${l}" class="${l === lang ? 'on' : ''}">${T.language[l]}</button>`).join('');
}

/** A button on the title screen that opens a list over it. */
export interface TitleList {
  label: string;
  list: (onBack: () => void) => HTMLElement;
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
   */
  title(
    opts: { summary?: string; achievements?: TitleList; board?: TitleList; setLang?: (l: Lang) => void },
    onStart: (choice: 'start' | 'continue' | 'new' | 'intro') => void,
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
         ${opts.board ? `<button class="btn board-btn">${opts.board.label}</button>` : ''}
       </div>
       ${opts.setLang ? `<div class="title-lang seg" aria-label="${T.language.label}">${langButtons()}</div>` : ''}`,
    );
    let done = false;
    const go = (choice: 'start' | 'continue' | 'new' | 'intro') => {
      if (done) return;
      done = true;
      this.hide();
      onStart(choice);
    };
    const btn = (sel: string, f: (b: HTMLButtonElement) => void) => {
      const b = d.querySelector<HTMLButtonElement>(sel);
      b?.addEventListener('click', (e) => {
        e.stopPropagation();
        f(b);
      });
    };
    btn('.intro-btn', () => go('intro'));
    // achievements and leaderboard open over the title (both are an `.ach-list`)
    const open = (o?: TitleList) => {
      if (!o || d.querySelector('.ach-list')) return;
      const list = o.list(() => list.remove());
      d.appendChild(list);
    };
    btn('.ach-btn', () => open(opts.achievements));
    btn('.board-btn', () => open(opts.board));
    d.querySelectorAll<HTMLButtonElement>('.title-lang button').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (b.dataset.lang !== lang) opts.setLang?.(b.dataset.lang as Lang);
      }),
    );
    btn('.continue-btn', () => go('continue'));
    let confirm = false;
    btn('.new-btn', (b) => {
      if (confirm) return go('new');
      confirm = true;
      b.textContent = T.titleMenu.confirmNew;
      b.classList.add('warn');
    });
    d.addEventListener('click', () => !d.querySelector('.ach-list') && go(hasSave ? 'continue' : 'start'));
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

  /** After the Extinguished: the Aschenkrone over the empty throne, to wear or to break. */
  crown(onChoose: (ending: Ending) => void): void {
    const C = T.crown;
    const d = this.show(
      'victory',
      `<div class="title-crown"></div><h1>${C.title}</h1><p>${C.text}</p>
       <div class="crown-choice">
         <div><button class="btn wear">${C.wear}</button><span>${C.wearHint}</span></div>
         <div><button class="btn break">${C.break}</button><span>${C.breakHint}</span></div>
       </div>`,
    );
    for (const [sel, ending] of [['.wear', 'worn'], ['.break', 'broken']] as const)
      d.querySelector(sel)!.addEventListener('click', () => {
        this.hide();
        onChoose(ending);
      });
  }

  /** End of an act: the run's numbers; before the last act the way on down, after it what the crown choice brought. */
  victory(g: Game, act: Act, go: { home: () => void; descend: () => void }, achievements?: string, ending?: Ending): void {
    const V = T.victory;
    const E = ending ? T.crown.ending[ending] : null;
    const best = g.stats.best;
    const bestHtml = best ? `<span style="color:${hex(RARITY_COLOR[best.rarity])}">${best.name}</span>` : '–';
    const d = this.show(
      'victory',
      `<h1>${E?.title ?? V.title[act]}</h1><p>${E?.text ?? V.text[act]}</p>
       <table class="stats">
         <tr><td>${T.victory.time}</td><td>${fmtTime(g.stats.time)}</td></tr>
         <tr><td>${T.victory.kills}</td><td>${g.stats.kills}</td></tr>
         <tr><td>${T.victory.level}</td><td>${g.hero.level}</td></tr>
         <tr><td>${T.victory.deaths}</td><td>${g.stats.deaths}</td></tr>
         <tr><td>${T.victory.best}</td><td>${bestHtml}</td></tr>
         ${achievements ? `<tr><td>${T.victory.achievements}</td><td>${achievements}</td></tr>` : ''}
       </table>
       <div class="act-end"><b>${V.actEnd[act]}</b><span>${E?.next ?? V.actNext[act]}</span></div>
       <div class="victory-buttons">${nextAct(act) ? `<button class="btn descend">${V.descend[act]}</button>` : ''}<button class="btn home">${V.button}</button></div>`,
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
