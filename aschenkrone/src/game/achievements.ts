import { ACHIEVEMENTS, STAT_IDS, SWIFT_BOSS_MINUTES, SWIFT_SHAFT, type AchievementDef, type AchievementId, type StatId } from '../data/achievements';
import { pageAct } from '../data/pages';
import { ACT1_QUESTS, ACT2_QUESTS } from '../data/quests';
import { TALENTS } from '../data/talents';
import type { Game } from './game';

/** What is stored in the profile (platform storage, not the save game). */
export interface AchievementData {
  version: 1;
  stats: Partial<Record<StatId, number>>;
  /** unlock time (ms since 1970) */
  unlocked: Partial<Record<AchievementId, number>>;
}

const KNOWN = new Set<string>(ACHIEVEMENTS.map((d) => d.id));

/** Validate stored data; anything unknown or broken is dropped (never throws). */
export function parseAchievements(x: unknown): AchievementData {
  const out: AchievementData = { version: 1, stats: {}, unlocked: {} };
  if (!x || typeof x !== 'object') return out;
  const o = x as { stats?: unknown; unlocked?: unknown };
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (o.stats && typeof o.stats === 'object')
    for (const id of STAT_IDS) {
      const v = (o.stats as Record<string, unknown>)[id];
      if (ok(v)) out.stats[id] = Math.floor(v);
    }
  if (o.unlocked && typeof o.unlocked === 'object')
    for (const [id, t] of Object.entries(o.unlocked)) if (KNOWN.has(id) && ok(t)) out.unlocked[id as AchievementId] = t;
  return out;
}

/**
 * The profile's achievements: statistics fed by the events of the game it is attached to (one at a time).
 * A new unlock is announced on that game's bus (`achievement`), so UI and sound react like to anything else.
 */
export class Achievements {
  readonly stats = {} as Record<StatId, number>;
  readonly unlocked = new Map<AchievementId, number>();
  /** changed since the last `toData()` */
  dirty = false;
  private game: Game | null = null;
  /** catching up with a loaded game: unlock without announcing */
  private quiet = false;
  private off: (() => void)[] = [];

  constructor(data?: AchievementData | null) {
    for (const id of STAT_IDS) this.stats[id] = data?.stats[id] ?? 0;
    for (const [id, t] of Object.entries(data?.unlocked ?? {})) this.unlocked.set(id as AchievementId, t);
    // goals may have changed since the data was stored: unlock quietly what is already reached
    for (const d of ACHIEVEMENTS) if (!this.unlocked.has(d.id) && this.stats[d.stat] >= d.goal) this.unlocked.set(d.id, Date.now());
  }

  get count(): number {
    return this.unlocked.size;
  }

  progress(d: AchievementDef): { n: number; done: boolean } {
    return { n: Math.min(d.goal, this.stats[d.stat]), done: this.unlocked.has(d.id) };
  }

  toData(): AchievementData {
    this.dirty = false;
    return { version: 1, stats: { ...this.stats }, unlocked: Object.fromEntries(this.unlocked) };
  }

  add(stat: StatId, n = 1): void {
    if (n <= 0) return;
    this.stats[stat] += n;
    this.changed(stat);
  }

  /** For `max` statistics: keep the highest value. */
  reach(stat: StatId, v: number): void {
    if (v <= this.stats[stat]) return;
    this.stats[stat] = v;
    this.changed(stat);
  }

  private changed(stat: StatId): void {
    this.dirty = true;
    for (const d of ACHIEVEMENTS) {
      if (d.stat !== stat || this.unlocked.has(d.id) || this.stats[stat] < d.goal) continue;
      this.unlocked.set(d.id, Date.now());
      if (!this.quiet) this.game?.bus.emit('achievement', { id: d.id });
    }
  }

  /** Follow this game from now on (the previous one is let go). Progress already in it counts at once. */
  attach(g: Game): void {
    for (const f of this.off) f();
    this.game = g;
    const on = g.bus.on.bind(g.bus);
    this.off = [
      on('death', (e) => {
        this.add('kills');
        if (e.type === 'glasengel') this.add('angelKills');
        else if (e.type === 'glockentraeger') this.add('bellKills');
        else if (e.type === 'leerenwandler') this.add('voidKills');
        else if (e.type === 'gefallener') this.add('knightKills');
        if (e.elite) this.add('elites');
        if (g.glutState === 'finsternis') this.add('darkKills');
      }),
      on('heroDeath', () => this.add('deaths')),
      on('floorStart', (e) => this.reach('depth', e.floor)),
      on('levelUp', (e) => this.reach('level', e.level)),
      on('brazierLit', (e) => !e.arena && this.add('braziers')),
      on('chestOpen', () => this.add('chests')),
      on('pageFound', () => this.pages(g)),
      on('questDone', () => this.quests(g)),
      on('runeFound', () => this.reach('runes', g.hero.runesFound.length)),
      on('talentLearned', () => this.reach('keystones', keystones(g))),
      on('salvage', (e) => this.add('salvaged', e.n)),
      on('reforged', (e) => !e.kept && this.add('reforges')),
      on('fittingSet', () => this.add('fittings')),
      on('trade', (e) => e.kind !== 'sell' && this.add('purchases')),
      on('pickup', (e) => (e.item.rarity === 'rare' ? this.add('rares') : e.item.rarity === 'unique' ? this.add('uniques') : undefined)),
      on('bastion', () => this.add('bastion')),
      on('brazierBlast', () => this.add('blasts')),
      on('crownChoice', (e) => this.add(e.ending === 'worn' ? 'crownWorn' : 'crownBroken')),
      on('shaftDepth', (e) => {
        this.reach('shaftDepth', e.depth);
        if (e.depth === SWIFT_SHAFT.depth && e.time <= SWIFT_SHAFT.minutes * 60) this.add('swiftShaft');
      }),
      on('shaftBoss', () => this.add('shaftBosses')),
      on('victory', (e) => {
        // the pit warden's achievements (ids stay as they are); acts 2 and 3 have their own
        if (e.act === 3) {
          this.add('kingKills');
          if (g.stats.deaths === 0) this.add('kingFlawless');
          return;
        }
        if (e.act === 2) {
          this.add('saintKills');
          if (g.stats.deaths === 0) this.add('saintFlawless');
          return;
        }
        this.add('bossKills');
        if (g.stats.deaths === 0) this.add('flawless');
        if (g.stats.time <= SWIFT_BOSS_MINUTES * 60) this.add('swiftBoss');
      }),
    ];
    this.sync(g);
  }

  /** Progress a (loaded) game already has – e.g. a save from before achievements existed. Unlocks quietly. */
  sync(g: Game): void {
    this.quiet = true;
    this.reach('depth', g.progress.maxFloor);
    this.reach('level', g.hero.level);
    this.pages(g);
    this.quests(g);
    this.reach('runes', g.hero.runesFound.length);
    this.reach('keystones', keystones(g));
    if (g.progress.bossKilled) this.reach('bossKills', 1);
    if (g.progress.saintKilled) this.reach('saintKills', 1);
    if (g.progress.kingKilled) this.reach('kingKills', 1);
    if (g.progress.ending) this.reach(g.progress.ending === 'worn' ? 'crownWorn' : 'crownBroken', 1);
    this.reach('shaftDepth', g.progress.shaft.best);
    this.reach('shaftBosses', g.progress.shaft.bosses);
    this.quiet = false;
  }

  /** Pages found in this game, per act. */
  private pages(g: Game): void {
    const ps = g.progress.pages;
    this.reach('pages', ps.filter((id) => pageAct(id) === 1).length);
    this.reach('pages2', ps.filter((id) => pageAct(id) === 2).length);
    this.reach('pages3', ps.filter((id) => pageAct(id) === 3).length);
  }

  /** The Chronicler's tasks done in this game, per act. */
  private quests(g: Game): void {
    const done = g.progress.quest.index;
    this.reach('quests', Math.min(done, ACT1_QUESTS));
    this.reach('quests2', Math.min(ACT2_QUESTS, Math.max(0, done - ACT1_QUESTS)));
    this.reach('quests3', Math.max(0, done - ACT1_QUESTS - ACT2_QUESTS));
  }
}

function keystones(g: Game): number {
  let n = 0;
  for (const d of TALENTS) if (d.keystone && (g.hero.talents[d.id] ?? 0) > 0) n++;
  return n;
}
