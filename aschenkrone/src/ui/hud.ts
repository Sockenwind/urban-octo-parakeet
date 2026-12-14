import { skillIcon } from '../art/icons';
import { ELITE, ELITE_COLORS } from '../data/enemies';
import { HERO, xpToNext } from '../data/balance';
import { SKILLS, SKILL_BAR, SKILL_PARAMS, SKILL_UNLOCK, skillUnlocked, type SkillId } from '../data/skills';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { currentQuest, questComplete, questProgress } from '../game/quests';
import { hex } from '../art/palette';
import { skillCooldown } from '../items/stats';
import { freePoints } from '../game/talents';
import { clockText } from '../i18n/deShafts';

const VIAL = `
<svg viewBox="0 0 100 120" class="vial-svg">
  <defs>
    <clipPath id="vialClip"><path d="M40 8 h20 v22 c22 8 34 26 34 46 c0 26 -20 40 -44 40 c-24 0 -44 -14 -44 -40 c0 -20 12 -38 34 -46 z"/></clipPath>
    <linearGradient id="bloodG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8202a"/><stop offset="1" stop-color="#4a0808"/></linearGradient>
    <radialGradient id="glassG" cx="0.35" cy="0.35" r="0.8"><stop offset="0" stop-color="rgba(255,255,255,0.10)"/><stop offset="1" stop-color="rgba(0,0,0,0.5)"/></radialGradient>
  </defs>
  <path d="M40 8 h20 v22 c22 8 34 26 34 46 c0 26 -20 40 -44 40 c-24 0 -44 -14 -44 -40 c0 -20 12 -38 34 -46 z" fill="#120a0a"/>
  <g clip-path="url(#vialClip)">
    <rect class="blood" x="0" y="40" width="100" height="90" fill="url(#bloodG)"/>
    <path class="wave" d="M0 40 q12 -4 25 0 t25 0 t25 0 t25 0 v6 h-100 z" fill="#e0323a" opacity="0.6"/>
  </g>
  <path d="M40 8 h20 v22 c22 8 34 26 34 46 c0 26 -20 40 -44 40 c-24 0 -44 -14 -44 -40 c0 -20 12 -38 34 -46 z" fill="url(#glassG)" stroke="#b08d57" stroke-width="3"/>
  <rect x="36" y="2" width="28" height="9" rx="2" fill="#5a4030" stroke="#b08d57" stroke-width="2"/>
  <path d="M22 60 q-4 14 4 26" stroke="rgba(255,255,255,0.35)" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;

const LANTERN = `
<svg viewBox="0 0 100 130" class="lantern-svg">
  <defs>
    <radialGradient id="flameG" cx="0.5" cy="0.65" r="0.6"><stop offset="0" stop-color="#fff4d6"/><stop offset="0.35" stop-color="#ffc060"/><stop offset="0.75" stop-color="#ff7a1a"/><stop offset="1" stop-color="rgba(194,65,12,0)"/></radialGradient>
    <radialGradient id="haloG" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="rgba(255,140,40,0.55)"/><stop offset="1" stop-color="rgba(255,100,20,0)"/></radialGradient>
  </defs>
  <path d="M50 4 a8 8 0 0 1 0 16" stroke="#b08d57" stroke-width="3" fill="none"/>
  <path d="M30 22 h40 l8 12 h-56 z" fill="#3a2a1c" stroke="#b08d57" stroke-width="2.5"/>
  <circle class="halo" cx="50" cy="74" r="40" fill="url(#haloG)"/>
  <rect x="26" y="34" width="48" height="74" fill="rgba(30,18,10,0.55)" stroke="#b08d57" stroke-width="2.5"/>
  <g class="flame-g" transform="translate(50 98)">
    <path class="flame" d="M0 0 C-16 -8 -14 -30 0 -52 C14 -30 16 -8 0 0 Z" fill="url(#flameG)"/>
  </g>
  <path d="M38 34 v74 M50 34 v74 M62 34 v74" stroke="#7a5a34" stroke-width="2"/>
  <path d="M22 108 h56 l-6 10 h-44 z" fill="#3a2a1c" stroke="#b08d57" stroke-width="2.5"/>
</svg>`;

interface Slot {
  id: SkillId | 'potion';
  el: HTMLDivElement;
  cd: HTMLDivElement;
  extra: HTMLDivElement;
}

/** Tracker line under the shards: the accepted task and how far it is. */
function questLine(g: Game): string {
  const p = g.progress;
  const q = currentQuest(p);
  if (!q || !p.quest.accepted) return '';
  const name = T.quests.texts[q.id].name;
  if (questComplete(p)) return `<b>${name}</b><span class="ready">${T.quests.readyShort}</span>`;
  const { n, target } = questProgress(p);
  return `<b>${name}</b><span>${target > 1 ? `${n}/${target}` : T.quests.texts[q.id].goal}</span>`;
}

export class Hud {
  readonly el: HTMLDivElement;
  readonly top: HTMLDivElement;
  private blood!: SVGRectElement;
  private wave!: SVGPathElement;
  private flameG!: SVGGElement;
  private halo!: SVGCircleElement;
  private hpText!: HTMLDivElement;
  private glutText!: HTMLDivElement;
  private xpFill!: HTMLDivElement;
  private xpText!: HTMLDivElement;
  private slots: Slot[] = [];
  private floorEl!: HTMLDivElement;
  private shardEl!: HTMLDivElement;
  private shardsShown = -1;
  private questEl!: HTMLDivElement;
  private questShown = '';
  /** in the shafts: the run's clock and the floor's modifiers (rewritten once a second) */
  private shaftEl!: HTMLDivElement;
  private shaftKey = -1;
  private enemyBar!: HTMLDivElement;
  /** what the enemy bar shows (rewritten only when it changes) */
  private barKey = '';
  /** an elite that just noticed the hero: the bar announces it for a few seconds */
  private focusId = 0;
  private focusUntil = 0;
  /** elites that noticed the hero while another one was announced: each gets its turn */
  private focusQueue: number[] = [];
  private last = '';

  /** Called when the potion slot is clicked. */
  onPotion: (() => void) | null = null;
  /** Called when the free-talent-points badge is clicked. */
  onBook: (() => void) | null = null;
  private badge!: HTMLDivElement;
  private badgeShown = -1;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="orb life ui-block"><div class="orb-art">${VIAL}</div><div class="orb-text hp"></div><div class="orb-label">${T.hp}</div></div>
      <div class="center">
        <div class="skills"></div>
        <div class="xp ui-block" title="${T.xp}"><div class="xp-fill"></div><div class="xp-text"></div><div class="talent-badge ui-block"></div></div>
      </div>
      <div class="orb lantern ui-block"><div class="orb-art">${LANTERN}</div><div class="orb-text glut"></div><div class="orb-label glut-state"></div></div>`;
    this.blood = this.el.querySelector('.blood')!;
    this.wave = this.el.querySelector('.wave')!;
    this.flameG = this.el.querySelector('.flame-g')!;
    this.halo = this.el.querySelector('.halo')!;
    this.hpText = this.el.querySelector('.orb-text.hp')!;
    this.glutText = this.el.querySelector('.orb-text.glut')!;
    this.xpFill = this.el.querySelector('.xp-fill')!;
    this.xpText = this.el.querySelector('.xp-text')!;
    this.badge = this.el.querySelector('.talent-badge')!;
    this.badge.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.onBook?.();
    });
    const bar = this.el.querySelector('.skills')!;
    const ids: (SkillId | 'potion')[] = [...SKILL_BAR, 'potion'];
    for (const id of ids) {
      const info = T.skills[id];
      const el = document.createElement('div');
      el.className = 'slot ui-block';
      const cost = id === 'potion' ? '' : id === 'glutnova' ? T.costAll : SKILLS[id].cost ? T.costGlut(SKILLS[id].cost) : '';
      const cdTxt = id !== 'potion' && SKILLS[id].cooldown ? ' · ' + T.cooldown(SKILLS[id].cooldown) : '';
      const lock = id === 'potion' || SKILL_UNLOCK[id] <= 1 ? '' : `<div class="lock">${T.skillLockShort(SKILL_UNLOCK[id])}</div>`;
      el.innerHTML = `<img src="${skillIcon(id)}" alt=""><div class="cd"></div><div class="key">${info.key}</div><div class="extra"></div>${lock}
        <div class="tip"><b>${info.name}</b><span>${cost}${cdTxt}</span><p>${info.desc}</p></div>`;
      bar.appendChild(el);
      this.slots.push({ id, el, cd: el.querySelector('.cd')!, extra: el.querySelector('.extra')! });
      if (id === 'potion') {
        el.classList.add('clickable');
        el.addEventListener('mousedown', (e) => {
          if (e.button === 0) this.onPotion?.();
        });
      }
    }
    this.top = document.createElement('div');
    this.top.className = 'hud-top';
    this.top.innerHTML = `<div class="floor-label"></div><div class="shard-count"></div><div class="tracks"><div class="shaft-track"></div><div class="quest-track"></div></div><div class="enemy-bar"><div class="name"></div><div class="bar"><div class="fill"></div><div class="marks"></div></div><div class="affixes"></div></div>`;
    this.floorEl = this.top.querySelector('.floor-label')!;
    this.shardEl = this.top.querySelector('.shard-count')!;
    this.questEl = this.top.querySelector('.quest-track')!;
    this.shaftEl = this.top.querySelector('.shaft-track')!;
    this.enemyBar = this.top.querySelector('.enemy-bar')!;
  }

  private shaftTrack(g: Game): void {
    const key = g.inShaft ? g.floor * 1e7 + Math.floor(g.progress.shaft.clock) : 0;
    if (key === this.shaftKey) return;
    this.shaftKey = key;
    this.shaftEl.style.display = key ? 'block' : 'none';
    if (!key) return;
    const S = T.shafts;
    this.shaftEl.innerHTML = `<b>${S.clock(clockText(g.progress.shaft.clock))}</b>${g.mods.map((m) => `<span>${S.mods[m].name}</span>`).join('')}`;
  }

  /** Let a skill slot glow for a moment (just learned). */
  flash(id: SkillId): void {
    const sl = this.slots.find((s) => s.id === id);
    if (!sl) return;
    sl.el.classList.remove('fresh');
    void sl.el.offsetWidth;
    sl.el.classList.add('fresh');
  }

  update(g: Game, hoverEnemy: number, time: number): void {
    const h = g.hero;
    const s = h.stats;
    const hpR = Math.max(0, Math.min(1, h.hp / s.maxHp));
    const y = 116 - hpR * 100;
    this.blood.setAttribute('y', y.toFixed(1));
    this.wave.setAttribute('transform', `translate(${((time * 18) % 25) - 25} ${(y - 40).toFixed(1)})`);
    this.hpText.textContent = `${Math.ceil(h.hp)} / ${s.maxHp}`;
    const gr = Math.max(0, Math.min(1, h.glut / s.glutMax));
    const flick = 1 + Math.sin(time * 11) * 0.04 + Math.sin(time * 23) * 0.03;
    const sc = (0.18 + gr * 0.95) * flick;
    this.flameG.setAttribute('transform', `translate(50 98) scale(${(sc * 0.9 + 0.1).toFixed(3)} ${sc.toFixed(3)})`);
    this.halo.setAttribute('r', (12 + gr * 36).toFixed(1));
    this.halo.setAttribute('opacity', (0.3 + gr * 0.7).toFixed(2));
    this.glutText.textContent = `${Math.floor(h.glut)} / ${s.glutMax}`;
    const st = g.glutState;
    const label = T.state[st];
    if (label !== this.last) {
      this.last = label;
      const lab = this.el.querySelector('.glut-state')! as HTMLElement;
      lab.textContent = label;
      lab.className = 'orb-label glut-state ' + st;
      (this.el.querySelector('.lantern') as HTMLElement).title = T.stateHint[st];
    }
    // skill bar
    for (const sl of this.slots) {
      let cdFrac = 0;
      let disabled = false;
      if (sl.id === 'potion') {
        cdFrac = h.potionCd / HERO.potionCooldown;
        disabled = h.potions <= 0;
        sl.extra.textContent = `×${h.potions}`;
      } else {
        const def = SKILLS[sl.id];
        const locked = !skillUnlocked(sl.id, h.level);
        sl.el.classList.toggle('locked', locked);
        if (locked) {
          sl.cd.style.background = 'none';
          sl.extra.textContent = '';
          continue;
        }
        const cd = skillCooldown(s, sl.id);
        if (cd) cdFrac = h.cooldowns[sl.id] / cd;
        const cost = sl.id === 'glutnova' ? SKILL_PARAMS.novaMin : Math.round(def.cost * s.glutCostMult);
        disabled = h.glut < cost;
        sl.extra.textContent = h.cooldowns[sl.id] > 0 ? Math.ceil(h.cooldowns[sl.id]).toString() : '';
      }
      sl.cd.style.background = cdFrac > 0 ? `conic-gradient(rgba(0,0,0,0.72) ${(cdFrac * 360).toFixed(1)}deg, transparent 0deg)` : 'none';
      sl.el.classList.toggle('disabled', disabled);
    }
    // xp
    const need = xpToNext(h.level);
    const xr = h.level >= HERO.maxLevel ? 1 : h.xp / need;
    this.xpFill.style.width = `${(xr * 100).toFixed(1)}%`;
    const free = freePoints(g);
    if (free !== this.badgeShown) {
      this.badgeShown = free;
      this.badge.textContent = T.heroBook.pointsHint(free);
      this.badge.style.display = free > 0 ? 'block' : 'none';
    }
    this.xpText.textContent = `${T.level(h.level)}${h.level < HERO.maxLevel ? ` · ${Math.floor(h.xp)} / ${need}` : ''}`;
    this.floorEl.textContent = g.inHub ? T.hub.name : g.layout.arena ? `${T.floor(g.floor)} · ${T.bossFloor[g.act]}` : `${T.floor(g.floor)} · ${T.zones[g.layout.zone]}`;
    if (h.shards !== this.shardsShown) {
      this.shardsShown = h.shards;
      this.shardEl.innerHTML = `<span class="shard-icon"></span>${T.shardsAmount(h.shards)}`;
    }
    this.shaftTrack(g);
    const quest = questLine(g);
    if (quest !== this.questShown) {
      this.questShown = quest;
      this.questEl.innerHTML = quest;
      this.questEl.style.display = quest ? 'block' : 'none';
    }
    // enemy bar: the boss when awake, else the hovered enemy, else an elite that just noticed the hero
    let focus = this.focusId && time < this.focusUntil ? g.enemyById(this.focusId) : undefined;
    while ((!focus || !focus.alive) && this.focusQueue.length) {
      this.focusId = this.focusQueue.shift()!;
      this.focusUntil = time + ELITE.announceTime;
      focus = g.enemyById(this.focusId);
    }
    const boss = g.bossId ? g.enemyById(g.bossId) : undefined;
    const hovered = hoverEnemy ? g.enemyById(hoverEnemy) : undefined;
    const e = boss && boss.alive && boss.boss?.awake ? boss : hovered && hovered.alive ? hovered : focus;
    if (!e || !e.alive) {
      this.enemyBar.style.display = 'none';
      return;
    }
    this.enemyBar.style.display = 'block';
    const key = `${e.id}`;
    if (key !== this.barKey) {
      this.barKey = key;
      this.enemyBar.classList.toggle('boss', !!e.boss);
      this.enemyBar.classList.toggle('elite', !!e.elite);
      (this.enemyBar.querySelector('.name') as HTMLElement).textContent = T.enemies[e.def.id] + (e.elite ? ` · ${T.elite}` : '');
      (this.enemyBar.querySelector('.marks') as HTMLElement).innerHTML = e.boss ? '<i style="left:60%"></i><i style="left:30%"></i>' : '';
      // each affix with what it does: the announcement must be readable at a glance
      (this.enemyBar.querySelector('.affixes') as HTMLElement).innerHTML = e.elite
        ? e.elite.map((a) => `<div><span style="color:${hex(ELITE_COLORS[a])}">${T.eliteAffix[a]}</span> <i>${T.eliteAffixDesc[a]}</i></div>`).join('')
        : '';
    }
    (this.enemyBar.querySelector('.fill') as HTMLElement).style.width = `${((e.hp / e.maxHp) * 100).toFixed(1)}%`;
  }

  /** An elite noticed the hero: show it and its affixes in the enemy bar for a few seconds. */
  announce(enemyId: number): void {
    if (this.focusQueue.length < 4) this.focusQueue.push(enemyId);
  }
}
