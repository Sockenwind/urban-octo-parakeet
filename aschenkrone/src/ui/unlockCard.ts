import { skillIcon } from '../art/icons';
import type { SkillId } from '../data/skills';
import { T } from '../i18n/de';

const SHOW_TIME = 7;

/** Card above the skill bar when the hero learns a skill on level up (several are shown one after another). */
export class UnlockCard {
  readonly el: HTMLDivElement;
  private queue: SkillId[] = [];
  private t = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'unlock-card';
  }

  show(id: SkillId): void {
    this.queue.push(id);
    if (this.t <= 0) this.next();
  }

  hide(): void {
    this.queue = [];
    this.t = 0;
    this.el.classList.remove('show');
  }

  private next(): void {
    const id = this.queue.shift();
    if (!id) {
      this.el.classList.remove('show');
      return;
    }
    const info = T.skills[id];
    this.el.innerHTML = `<img src="${skillIcon(id)}" alt=""><div><div class="uc-head">${T.skillNew}</div><div class="uc-name">${info.name}<span>${T.skillKey(info.key)}</span></div><p>${info.desc}</p></div>`;
    this.el.classList.add('show');
    this.t = SHOW_TIME;
  }

  update(dt: number): void {
    if (this.t <= 0) return;
    this.t -= dt;
    if (this.t <= 0) this.next();
  }
}
