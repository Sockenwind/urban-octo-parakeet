import { HERO, armorReduction, lightRadius, xpToNext } from '../data/balance';
import type { Game } from '../game/game';
import { T } from '../i18n';
import { estimateDps } from '../items/stats';

const n = (v: number, d = 0) => T.num(v, d);

/** Character window (C): derived hero values. */
export class CharSheet {
  readonly el: HTMLDivElement;
  open = false;
  private last = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'panel charsheet ui-block';
    this.el.style.display = 'none';
  }

  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
    this.el.style.display = this.open ? 'block' : 'none';
    this.last = '';
  }

  update(g: Game): void {
    if (!this.open) return;
    const h = g.hero;
    const s = h.stats;
    const C = T.charStats;
    const red = armorReduction(s.armor, h.level) * 100;
    const rows: [string, string][] = [
      [C.level, String(h.level)],
      [C.xp, h.level >= HERO.maxLevel ? '–' : `${Math.floor(h.xp)} / ${xpToNext(h.level)}`],
      [C.life, `${Math.ceil(h.hp)} / ${s.maxHp}`],
      [C.damage, `${s.dmgMin}–${s.dmgMax}${s.dmgPct ? ` (+${T.pct(Math.round(s.dmgPct * 100))})` : ''}`],
      [C.dps, n(estimateDps(s), 1)],
      [C.attackTime, `${n(s.atkTime, 2)} s`],
      [C.armor, String(s.armor)],
      [C.reduction, T.pct(red)],
      [C.block, T.pct(s.block * 100)],
      [C.crit, T.pct(s.critChance * 100)],
      [C.critDmg, T.pct(s.critMult * 100)],
      [C.glutMax, String(s.glutMax)],
      [C.light, `${n(lightRadius(h.glut, s.glutMax, s.lightBonus), 1)} m (${n(lightRadius(s.glutMax, s.glutMax, s.lightBonus), 1)} m max.)`],
      [C.move, `${n(s.moveSpeed, 1)} m/s`],
      [C.regen, `${n(s.lifeRegen)} /s`],
      [C.leech, T.pct(s.leech * 100)],
      [C.fire, String(s.fireFlat)],
      [C.glutPerHit, `+${3 + s.glutPerHit}`],
      [C.cost, T.pct(s.glutCostMult * 100)],
    ];
    const html = `<h3>${T.character}</h3><table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;
    if (html !== this.last) {
      this.last = html;
      this.el.innerHTML = html;
    }
  }
}
