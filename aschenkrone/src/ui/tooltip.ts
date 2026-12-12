import { AFFIX_BY_ID } from '../data/affixes';
import { FITTING_BY_ID } from '../data/fittings';
import { fittingFxHtml } from './lamp';
import { BASE_BY_ID } from '../data/bases';
import type { Hero } from '../game/entities';
import { T } from '../i18n/de';
import { isTwoHanded } from '../items/inventory';
import { computeStats, estimateDps, type HeroStats } from '../items/stats';
import type { Item } from '../items/types';

const fmt = (v: number, digits = 0) => v.toFixed(digits).replace('.', ',');

interface Diff {
  label: string;
  v: number;
  digits: number;
  unit: string;
  invert?: boolean;
}

/** The comparison sums up what changes, in the few values that matter most – the affixes are listed above it. */
function statDiffs(a: HeroStats, b: HeroStats): Diff[] {
  const out: Diff[] = [
    { label: T.charStats.dps, v: estimateDps(b) - estimateDps(a), digits: 1, unit: '' },
    { label: T.charStats.life, v: b.maxHp - a.maxHp, digits: 0, unit: '' },
    { label: T.charStats.armor, v: b.armor - a.armor, digits: 0, unit: '' },
    { label: T.charStats.block, v: (b.block - a.block) * 100, digits: 0, unit: ' %' },
    { label: T.weaver.refract, v: (b.refract - a.refract) * 100, digits: 0, unit: ' %' },
  ];
  return out.filter((d) => Math.abs(d.v) >= (d.digits ? 0.05 : 0.5));
}

export function itemHtml(item: Item, hero: Hero | null, equipped = false, extra = ''): string {
  const base = BASE_BY_ID[item.base];
  const lines: string[] = [];
  lines.push(`<div class="tt-name r-${item.rarity}">${item.name}</div>`);
  lines.push(`<div class="tt-type">${T.rarity[item.rarity]} · ${T.bases[base.id as keyof typeof T.bases]}${equipped ? ` · <i>${T.equipped}</i>` : ''}</div>`);
  if (base.weapon && item.dmgMin !== undefined) {
    lines.push(`<div class="tt-base">${T.weaponDamage(item.dmgMin, item.dmgMax!)}</div>`);
    lines.push(`<div class="tt-base dim">${T.swingTime(base.weapon.swing)}</div>`);
    if (base.weapon.twoHanded) lines.push(`<div class="tt-base dim">${T.twoHanded}</div>`);
  }
  if (item.block) lines.push(`<div class="tt-base">${T.blockValue(item.block)}</div>`);
  if (item.refract) lines.push(`<div class="tt-base">${T.weaver.refractValue(item.refract)}</div>`);
  if (item.armor) lines.push(`<div class="tt-base">${T.armorValue(item.armor)}</div>`);
  if (item.glutMax) lines.push(`<div class="tt-base">${T.baseGlut(item.glutMax)}</div>`);
  if (item.affixes.length) {
    lines.push('<div class="tt-sep"></div>');
    item.affixes.forEach((a, i) => {
      if (!AFFIX_BY_ID[a.id]) return;
      lines.push(`<div class="tt-affix${item.forged === i ? ' forged' : ''}">${T.affixes[a.id as keyof typeof T.affixes].text(a.value)}</div>`);
    });
    if (item.reforges) lines.push(`<div class="tt-forged">${T.craft.forge.ttTries(item.reforges)}</div>`);
  }
  if (item.fitting) lines.push(`<div class="tt-sep"></div><div class="tt-fitting"><b>${T.craft.lamp.tooltip(T.craft.fittings[item.fitting])}</b>${fittingFxHtml(FITTING_BY_ID[item.fitting])}</div>`);
  if (item.unique) lines.push(`<div class="tt-unique">${T.uniques[item.unique].text}</div>`);
  lines.push(`<div class="tt-ilvl">${T.itemLevel(item.ilvl)}</div>`);
  if (hero && !equipped) {
    const cur = hero.equipment[item.slot];
    if (item.slot === 'shield' && isTwoHanded(hero.equipment.weapon)) lines.push(`<div class="tt-sep"></div><div class="tt-cmp down">${T.notBesideTwoHanded}</div>`);
    else if (cur !== item) {
      // a two-handed weapon takes the shield off
      const after = computeStats(hero.level, { ...hero.equipment, [item.slot]: item, ...(isTwoHanded(item) ? { shield: null } : {}) }, hero.talents, hero.cls);
      const diffs = statDiffs(hero.stats, after);
      if (diffs.length) {
        lines.push(`<div class="tt-sep"></div><div class="tt-cmp-title">${T.compare}${cur ? ` (${cur.name})` : ''}</div>`);
        for (const d of diffs) {
          const good = d.invert ? d.v < 0 : d.v > 0;
          lines.push(`<div class="tt-cmp ${good ? 'up' : 'down'}">${d.v > 0 ? '+' : '−'}${fmt(Math.abs(d.v), d.digits)}${d.unit} ${d.label}</div>`);
        }
      }
    }
  }
  if (extra) lines.push(`<div class="tt-sep"></div><div class="tt-price">${extra}</div>`);
  return `<div class="tt r-${item.rarity}-frame">${lines.join('')}</div>`;
}

/** Floating tooltip that follows the mouse and stays on screen. */
export class Tooltip {
  readonly el: HTMLDivElement;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'tooltip';
    this.el.style.display = 'none';
  }

  show(html: string, x: number, y: number): void {
    this.el.innerHTML = html;
    this.el.style.display = 'block';
    const r = this.el.getBoundingClientRect();
    let left = x + 18;
    let top = y - r.height - 12;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 18;
    if (top < 8) top = Math.min(window.innerHeight - r.height - 8, y + 18);
    this.el.style.left = `${Math.max(8, left)}px`;
    this.el.style.top = `${Math.max(8, top)}px`;
  }

  hide(): void {
    this.el.style.display = 'none';
  }
}
