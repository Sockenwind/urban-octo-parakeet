import { PAGE_COUNT, pageFloor } from '../data/pages';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { QUESTS } from '../data/quests';
import { currentQuest, questComplete, questProgress } from '../game/quests';

/** The Chronicler's tasks: the current one with its progress, then the finished ones. */
function questsHtml(g: Game): string {
  const p = g.progress;
  const Q = T.quests;
  const q = currentQuest(p);
  let cur: string;
  if (!q) cur = `<div class="jr-quest done"><span>${Q.allDone}</span></div>`;
  else if (!p.quest.accepted) cur = `<div class="jr-quest"><span>${Q.available}</span></div>`;
  else {
    const t = Q.texts[q.id];
    const done = questComplete(p);
    const { n, target } = questProgress(p);
    cur = `<div class="jr-quest${done ? ' done' : ''}"><span><b>${t.name}</b><br><small>${t.goal}</small></span><small>${done ? Q.readyShort : target > 1 ? `${n}/${target}` : ''}</small></div>`;
  }
  const finished = QUESTS.slice(0, p.quest.index).map((d) => Q.texts[d.id].name);
  return cur + (finished.length ? `<div class="jr-finished">${Q.finished}: ${finished.join(' · ')}</div>` : '');
}

/**
 * Journal window (J): open tasks of the Chronicler and the pages of Jost's diary.
 * Found pages are buttons (mouse now, gamepad focus later); the chosen one is shown below the list.
 */
export class JournalPanel {
  readonly el: HTMLDivElement;
  open = false;
  private sel = -1;
  private last = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'panel journal ui-block';
    this.el.style.display = 'none';
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.jr-page');
      if (!b || b.disabled) return;
      e.stopPropagation();
      this.sel = Number(b.dataset.id);
      this.last = '';
    });
  }

  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
    this.el.style.display = this.open ? 'block' : 'none';
    this.last = '';
  }

  /** Open with a page selected (e.g. right after reading it). */
  showPage(id: number): void {
    this.sel = id;
    this.toggle(true);
  }

  update(g: Game): void {
    if (!this.open) return;
    const p = g.progress;
    if (this.sel >= 0 && !p.pages.includes(this.sel)) this.sel = -1;
    const rows: string[] = [];
    for (let id = 0; id < PAGE_COUNT; id++) {
      const found = p.pages.includes(id);
      const given = p.delivered.includes(id);
      const label = found ? T.pages.texts[id].head : T.journal.missing(pageFloor(id));
      const cls = ['jr-page', found ? '' : 'missing', given ? 'given' : '', id === this.sel ? 'sel' : ''].join(' ');
      rows.push(`<button class="${cls}" data-id="${id}"${found ? '' : ' disabled'}><b>${id + 1}</b>${label}</button>`);
    }
    const page = this.sel >= 0 ? T.pages.texts[this.sel] : null;
    const reading = page
      ? `<div class="jr-read"><div class="jr-head">${page.head}${p.delivered.includes(this.sel) ? `<span>${T.journal.delivered}</span>` : ''}</div><p>${page.text}</p></div>`
      : `<div class="jr-read jr-empty">${p.pages.length ? T.journal.choose : T.pages.hint}</div>`;
    const quests = questsHtml(g);
    const html = `<h3>${T.journal.title}</h3>${quests ? `<h4>${T.journal.quests}</h4>${quests}` : ''}<h4>${T.journal.pages(p.pages.length)}</h4><div class="jr-grid">${rows.join('')}</div>${reading}`;
    if (html !== this.last) {
      this.last = html;
      this.el.innerHTML = html;
    }
  }
}
