import { canPay } from '../data/crafting';
import { FITTINGS, FIT_GOOD, type FitStat, type FittingDef, type FittingId } from '../data/fittings';
import { fittingOffered, setFitting } from '../game/crafting';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { itemHead, purseHtml } from './forge';

/** The effects of a fitting as coloured lines (green helps, red hurts). */
export function fittingFxHtml(d: FittingDef): string {
  return (Object.entries(d.fx) as [FitStat, number][])
    .map(([k, v]) => `<span class="${v * FIT_GOOD[k] > 0 ? 'up' : 'down'}">${T.craft.fitFx[k](v)}</span>`)
    .join('');
}

/** Oswin's workbench (left side, the inventory on the right): one fitting for the worn lantern, chosen by button. */
export class LampPanel {
  readonly el: HTMLDivElement;
  open = false;
  game: Game | null = null;
  notify: (text: string) => void = () => {};
  private last = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'panel lamp craft ui-block';
    this.el.style.display = 'none';
    this.el.addEventListener('click', (e) => {
      const g = this.game;
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act="fit"]');
      if (!g || !t || (t as HTMLButtonElement).disabled) return;
      e.stopPropagation();
      const id = t.dataset.v as FittingId;
      if (setFitting(g, id) === 'ok') this.notify(T.craft.lamp.done(T.craft.fittings[id]));
      this.last = '';
      this.update();
    });
  }

  show(): void {
    this.open = true;
    this.el.style.display = 'block';
    this.last = '';
    this.update();
  }

  hide(): void {
    this.open = false;
    this.el.style.display = 'none';
  }

  update(): void {
    const g = this.game;
    if (!this.open || !g) return;
    const L = T.craft.lamp;
    const h = g.hero;
    const lantern = h.equipment.lantern;
    const parts = [`<h3>${L.title}</h3>`, purseHtml(g)];
    if (!lantern) parts.push(`<div class="cr-empty">${L.noLantern}</div>`);
    else {
      parts.push(itemHead(lantern, `${L.lantern} · ${lantern.fitting ? T.craft.fittings[lantern.fitting] : L.none}`));
      parts.push(`<p class="cr-note">${L.intro}</p>`);
      const cards = FITTINGS.map((d) => {
        const offered = fittingOffered(g, d.id);
        const active = lantern.fitting === d.id;
        const pay = canPay({ ...h.materials, shards: h.shards }, d.cost);
        const foot = active ? `<em class="tag">${L.current}</em>` : !offered ? `<em class="tag">${L.locked(d.minFloor)}</em>` : `<em class="${pay === 'ok' ? '' : 'short'}">${T.craft.cost(d.cost)}</em>`;
        const cls = ['lp-card', active ? 'active' : '', offered ? '' : 'locked'].join(' ');
        return `<button class="${cls}" data-act="fit" data-v="${d.id}"${offered && !active && pay === 'ok' ? '' : ' disabled'}><b>${T.craft.fittings[d.id]}</b><p>${fittingFxHtml(d)}</p>${foot}</button>`;
      });
      parts.push(`<div class="lp-cards">${cards.join('')}</div>`);
    }
    const html = parts.join('');
    if (html !== this.last) {
      this.last = html;
      this.el.innerHTML = html;
    }
  }
}
