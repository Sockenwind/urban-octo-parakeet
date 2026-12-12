import { skillIcon } from '../art/icons';
import { branchEmblem, talentIcon } from '../art/talentIcons';
import { RUNES, runeSkillsOf, runesOf, type RuneId } from '../data/runes';
import { SKILL_UNLOCK, skillUnlocked } from '../data/skills';
import { CLASS_BRANCHES, TALENTS, TALENT_BY_ID, TIER_GATE, canLearn, spentInBranch, talentClass, tierOpen, type TalentDef, type TalentId, type TalentStat } from '../data/talents';
import type { Game } from '../game/game';
import { setRune } from '../game/runes';
import { freePoints, learnTalent } from '../game/talents';
import { T } from '../i18n/de';

type Tab = 'talents' | 'runes';

/** Values of a talent at a rank (per-rank values × rank). */
function at(d: TalentDef, rank: number): Partial<Record<TalentStat, number>> {
  const v: Partial<Record<TalentStat, number>> = {};
  for (const [k, n] of Object.entries(d.per ?? {}) as [TalentStat, number][]) v[k] = Math.round(n * rank * 100) / 100;
  return v;
}

/** The rank ring around a talent medallion: one arc per rank, the learned ones lit (SVG, 52 × 52). */
function rankRing(rank: number, max: number): string {
  const gap = 0.34;
  const arcs: string[] = [];
  for (let i = 0; i < max; i++) {
    const a0 = -Math.PI / 2 + (i / max) * Math.PI * 2 + gap / 2;
    const a1 = a0 + (Math.PI * 2) / max - gap;
    const p = (a: number) => `${(26 + Math.cos(a) * 24).toFixed(2)} ${(26 + Math.sin(a) * 24).toFixed(2)}`;
    arcs.push(`<path${i < rank ? ' class="on"' : ''} d="M ${p(a0)} A 24 24 0 0 1 ${p(a1)}"/>`);
  }
  return `<svg class="tl-ring" viewBox="0 0 52 52" aria-hidden="true">${arcs.join('')}</svg>`;
}

/** What a talent does at a rank, as text. */
export function talentText(id: TalentId, rank: number): string {
  return T.talents[id].text(at(TALENT_BY_ID[id], Math.max(1, rank)));
}

/**
 * Hero book (T): the talent tree and the Glutrunen. Pauses the game while open.
 * Everything is a button: a talent is chosen first, then learned with the button below the details
 * (mouse now, gamepad focus later), a found rune is set by choosing it.
 */
export class HeroBook {
  readonly el: HTMLDivElement;
  open = false;
  tab: Tab = 'talents';
  selected: TalentId = 'zaeheHaut';
  game: Game | null = null;
  /** status lines (learned, set) go to the message area */
  notify: ((text: string) => void) | null = null;
  private last = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'herobook ui-block';
    this.el.style.display = 'none';
    this.el.addEventListener('click', (e) => this.click(e));
  }

  toggle(force?: boolean, tab?: Tab): void {
    this.open = force ?? !this.open;
    if (tab) this.tab = tab;
    // the chosen talent belongs to the hero's own tree
    const cls = this.game?.hero.cls;
    if (cls && talentClass(this.selected) !== cls) this.selected = TALENTS.find((d) => d.branch === CLASS_BRANCHES[cls][0])?.id ?? this.selected;
    this.el.style.display = this.open ? 'block' : 'none';
    this.last = '';
  }

  private click(e: MouseEvent): void {
    const g = this.game;
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!g || !t || (t as HTMLButtonElement).disabled) return;
    e.stopPropagation();
    const v = t.dataset.v ?? '';
    switch (t.dataset.act) {
      case 'close':
        this.toggle(false);
        break;
      case 'tab':
        this.tab = v as Tab;
        break;
      case 'talent':
        this.selected = v as TalentId;
        break;
      case 'learn':
        if (learnTalent(g, this.selected) === 'ok') this.notify?.(T.heroBook.learned(T.talents[this.selected].name, g.hero.talents[this.selected] ?? 0));
        break;
      case 'rune': {
        const def = RUNES.find((r) => r.id === v);
        if (def && setRune(g, def.skill, def.id)) this.notify?.(T.heroBook.runes.set(T.heroBook.runes.texts[def.id].name, T.skills[def.skill].name));
        break;
      }
    }
    this.last = '';
  }

  update(g: Game): void {
    if (!this.open) return;
    const H = T.heroBook;
    const free = freePoints(g);
    const tabs = (['talents', 'runes'] as Tab[])
      .map((t) => `<button class="hb-tab${t === this.tab ? ' sel' : ''}" data-act="tab" data-v="${t}">${t === 'talents' ? H.tabTalents : H.tabRunes}${t === 'talents' && free > 0 ? ` <i>${free}</i>` : ''}</button>`)
      .join('');
    const body = this.tab === 'talents' ? this.talentsHtml(g, free) : this.runesHtml(g);
    const html = `<button class="hb-close" data-act="close" aria-label="×">×</button><h3>${H.title}</h3><div class="hb-tabs">${tabs}</div>${body}<div class="hb-keys">${H.keyHint}</div>`;
    if (html !== this.last) {
      this.last = html;
      this.el.innerHTML = html;
    }
  }

  private talentsHtml(g: Game, free: number): string {
    const H = T.heroBook;
    const r = g.hero.talents;
    const cols = CLASS_BRANCHES[g.hero.cls].map((b) => {
      const rows: string[] = [];
      let lit = 0;
      for (let tier = 0; tier < TIER_GATE.length; tier++) {
        const open = tierOpen(r, b, tier);
        if (open) lit = tier;
        const nodes = TALENTS.filter((d) => d.branch === b && d.tier === tier)
          .map((d) => {
            const rank = r[d.id] ?? 0;
            const can = canLearn(r, g.hero.level, d.id) === 'ok';
            const cls = ['tl-node', d.keystone ? 'key' : '', rank > 0 ? 'has' : '', rank >= d.maxRank ? 'max' : '', can ? 'can' : '', d.id === this.selected ? 'sel' : ''].join(' ');
            const ring = d.keystone ? '' : rankRing(rank, d.maxRank);
            return `<button class="${cls}" data-act="talent" data-v="${d.id}"><span class="tl-medal"><img src="${talentIcon(d.id)}" alt="">${ring}</span><span class="tl-name">${T.talents[d.id].name}</span></button>`;
          })
          .join('');
        const gate = tier > 0 ? `<span class="tl-gate${open ? ' on' : ''}"><i>${TIER_GATE[tier]}</i></span>` : '';
        rows.push(`<div class="tl-row${open ? ' open' : ' locked'}">${gate}${nodes}</div>`);
      }
      const head = `<div class="tl-head"><img class="tl-emblem" src="${branchEmblem(b)}" alt=""><div><b>${H.branches[b]}</b><small>${H.branchHints[b]}</small><span>${H.spent(spentInBranch(r, b))}</span></div></div>`;
      return `<div class="tl-col b-${b}" style="--lit:${lit}">${head}<div class="tl-trunk">${rows.join('')}</div></div>`;
    }).join('');
    return `<div class="tl-points${free > 0 ? ' some' : ''}">${free > 0 ? H.points(free) : H.noPoints}</div><div class="tl-wrap"><div class="tl-tree">${cols}</div>${this.detailHtml(g)}</div>`;
  }

  private detailHtml(g: Game): string {
    const H = T.heroBook;
    const d = TALENT_BY_ID[this.selected];
    const r = g.hero.talents;
    const rank = r[d.id] ?? 0;
    const check = canLearn(r, g.hero.level, d.id);
    const lines: string[] = [];
    if (rank > 0) lines.push(`<div class="tl-eff"><b>${H.now}</b>${talentText(d.id, rank)}</div>`);
    if (rank < d.maxRank) lines.push(`<div class="tl-eff next"><b>${rank > 0 ? H.next : d.keystone ? H.keystone : H.rank(1, d.maxRank)}</b>${talentText(d.id, rank + 1)}</div>`);
    if (check === 'tierLocked') lines.push(`<div class="tl-warn">${H.needs(TIER_GATE[d.tier], H.branches[d.branch])}</div>`);
    else if (check === 'noPoints') lines.push(`<div class="tl-warn">${H.noPoints}</div>`);
    const button = check === 'maxed' ? `<div class="tl-maxed">${H.maxed}</div>` : `<button class="btn tl-learn" data-act="learn"${check === 'ok' ? '' : ' disabled'}>${H.learn}</button>`;
    const medal = `<span class="tl-medal${d.keystone ? ' key' : ''}"><img src="${talentIcon(d.id)}" alt="">${d.keystone ? '' : rankRing(rank, d.maxRank)}</span>`;
    const title = `<div class="tl-dtitle${rank > 0 ? ' has' : ''}">${medal}<div><div class="tl-dname">${T.talents[d.id].name}</div><div class="tl-dmeta">${H.branches[d.branch]} · ${d.keystone ? H.keystone : H.rank(rank, d.maxRank)}</div></div></div>`;
    return `<div class="tl-detail b-${d.branch}">${title}${lines.join('')}${button}</div>`;
  }

  private runesHtml(g: Game): string {
    const R = T.heroBook.runes;
    const h = g.hero;
    const skills = runeSkillsOf(h.cls);
    const total = skills.reduce((n, s) => n + runesOf(s).length, 0);
    const rows = skills.map((skill) => {
      const learned = skillUnlocked(skill, h.level);
      const cards = runesOf(skill)
        .map((def) => {
          const id: RuneId = def.id;
          const found = h.runesFound.includes(id);
          const active = h.runes[skill] === id;
          const t = R.texts[id];
          const tag = active ? `<small>${R.active}</small>` : '';
          const missing = found ? '' : `<em>${R.missing}</em>`;
          return `<button class="rn-card${found ? '' : ' missing'}${active ? ' active' : ''}" data-act="rune" data-v="${id}"${found && !active ? '' : ' disabled'}><b>${t.name}</b>${tag}<p>${t.text}</p>${missing}</button>`;
        })
        .join('');
      const info = learned ? T.skillKey(T.skills[skill].key) : R.skillLocked(SKILL_UNLOCK[skill]);
      return `<div class="rn-skill${learned ? '' : ' locked'}"><img src="${skillIcon(skill)}" alt=""><div class="rn-sname">${T.skills[skill].name}<small>${info}</small></div><div class="rn-cards">${cards}</div></div>`;
    }).join('');
    return `<div class="rn-list">${rows}</div><div class="rn-foot"><b>${R.count(h.runesFound.length, total)}</b> · ${h.runesFound.length ? R.pick : ''} ${R.sources}</div>`;
  }
}
