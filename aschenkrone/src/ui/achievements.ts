import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, type AchievementId } from '../data/achievements';
import type { Achievements } from '../game/achievements';
import { T } from '../i18n';

const SHOW_TIME = 6;

/** Small card in the top right corner when an achievement unlocks (several are queued). */
export class AchievementToast {
  readonly el: HTMLDivElement;
  private queue: AchievementId[] = [];
  private t = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'ach-toast';
  }

  show(id: AchievementId): void {
    this.queue.push(id);
    if (this.t <= 0) this.next();
  }

  private next(): void {
    const id = this.queue.shift();
    if (!id) {
      this.el.classList.remove('show');
      return;
    }
    const tx = T.achievements.list[id];
    this.el.innerHTML = `<div class="ach-emblem on"></div><div><div class="ach-head">${T.achievements.unlocked}</div><div class="ach-name">${tx.name}</div><p>${tx.desc(ACHIEVEMENT_BY_ID[id].goal)}</p></div>`;
    this.el.classList.add('show');
    this.t = SHOW_TIME;
  }

  update(dt: number): void {
    if (this.t <= 0) return;
    this.t -= dt;
    if (this.t <= 0) this.next();
  }
}

/** The full list: unlocked ones first (newest on top), then the rest with their progress. */
export function buildAchievementList(ach: Achievements, onBack: () => void): HTMLElement {
  const A = T.achievements;
  const d = document.createElement('div');
  d.className = 'ach-list ui-block';
  const order = [...ACHIEVEMENTS].sort((a, b) => (ach.unlocked.get(b.id) ?? -1) - (ach.unlocked.get(a.id) ?? -1));
  const rows = order.map((def) => {
    const { n, done } = ach.progress(def);
    const tx = A.list[def.id];
    const secret = def.hidden && !done;
    const name = secret ? A.hidden : tx.name;
    const desc = secret ? A.hiddenDesc : tx.desc(def.goal);
    const t = ach.unlocked.get(def.id);
    const right = done && t ? `<small>${A.on(T.date(new Date(t)))}</small>` : !secret && def.goal > 1 ? `<div class="ach-bar"><i style="width:${((n / def.goal) * 100).toFixed(1)}%"></i></div><small>${A.progress(n, def.goal)}</small>` : '';
    return `<div class="ach-row${done ? ' done' : ''}" data-id="${def.id}"><div class="ach-emblem${done ? ' on' : ''}"></div><div class="ach-text"><b>${name}</b><span>${desc}</span></div><div class="ach-right">${right}</div></div>`;
  });
  d.innerHTML = `<div class="ach-count">${A.count(ach.count, ACHIEVEMENTS.length)}</div><div class="ach-rows">${rows.join('')}</div><div class="buttons"><button class="btn ach-back">${A.back}</button></div>`;
  const back = d.querySelector<HTMLButtonElement>('.ach-back')!;
  back.addEventListener('click', (e) => {
    e.stopPropagation();
    onBack();
  });
  d.addEventListener('click', (e) => e.stopPropagation());
  return d;
}
