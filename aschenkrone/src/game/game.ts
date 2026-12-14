import { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { dist } from '../core/math';
import { HERO, LOOT, SCALING, enemyLevelForFloor, type GlutState } from '../data/balance';
import { ELITE, ENEMIES, type EliteAffixId, type EnemyTypeId } from '../data/enemies';
import { FLOORS, waypointsUpTo, type ZoneId } from '../data/floors';
import type { SkillId } from '../data/skills';
import { generateItem, itemScore, startLantern, startShield, startWeapon } from '../items/itemGen';
import type { TradeResult, VendorId } from '../items/shop';
import { endAct, enterFloor, enterHub } from './places';
import { buyPotionFrom, buyWare, sellFromInventory } from './trading';
import type { ForgeOffer } from './crafting';
import { computeStats } from '../items/stats';
import type { Item, Rarity } from '../items/types';
import { RARITIES } from '../items/types';
import { circleFree } from '../world/collision';
import type { FloorLayout } from '../world/dungeonGen';
import type { Fog } from '../world/fog';
import type { FlowField } from '../world/pathfinding';
import type { TileMap } from '../world/tilemap';
import {
  Enemy,
  Hero,
  type Drop,
  type Hazard,
  type Intent,
  type Pickup,
  type Projectile,
  type QueuedSkill,
  type Telegraph,
  type WorldObject,
} from './entities';
import type { GameEvents } from './events';
import { updateEnemies } from './enemySystem';
import { updateGlut } from './glutSystem';
import { updateHero, usePotion } from './heroSystem';
import { dropItem, updatePickups } from './lootSystem';
import { updateProjectiles } from './projectiles';
import { updateElites } from './eliteSystem';
import { killEnemy } from './combat';
import { NEW_QUEST_STATE, trackQuests, type QuestState } from './quests';

export type GameMode = 'play' | 'dead' | 'victory';

/** How the hero arrives in the settlement. */
export type HubArrival = 'start' | 'lift' | 'portal';

export type Ending = 'worn' | 'broken';

export interface Progress {
  /** deepest floor reached (waypoints) */
  maxFloor: number;
  /** the pit warden (end of act 1) */
  bossKilled: boolean;
  /** the wax saint (end of act 2) */
  saintKilled: boolean;
  /** the Extinguished, once the sun king (end of act 3) */
  kingKilled: boolean;
  /** what the knight did with the Aschenkrone after him: wore it (the sun returns) or broke it */
  ending: Ending | null;
  /** counts trips back to the settlement; every trip down gets freshly generated floors */
  descent: number;
  hubVisits: number;
  /** journal pages picked up (ids) */
  pages: number[];
  /** journal pages handed to the Chronicler (ids) */
  delivered: number[];
  /** the Chronicler's task chain */
  quest: QuestState;
  /** zones whose first elite already left a Glutrune */
  runeZones: ZoneId[];
}

/** A lit brazier the hero returned to the settlement from (the lift can bring them back there). */
export interface Portal {
  floor: number;
  brazier: number;
  descent: number;
}

export interface LightSource {
  x: number;
  y: number;
  r: number;
}

export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly seed: number;
  floor = 1;
  layout!: FloorLayout;
  map!: TileMap;
  fog!: Fog;
  flow!: FlowField;
  flowTile = -1;
  hero = new Hero();
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  objects: WorldObject[] = [];
  drops: Drop[] = [];
  pickups: Pickup[] = [];
  hazards: Hazard[] = [];
  telegraphs: Telegraph[] = [];
  lights: LightSource[] = [];
  lantern = 6;
  glutState: GlutState = 'glimmen';
  shadowT = 3;
  time = 0;
  hitstop = 0;
  mode: GameMode = 'play';
  intent: Intent = { kind: 'none' };
  queued: QueuedSkill | null = null;
  god = false;
  bossId = 0;
  victoryT = -1;
  stats = { kills: 0, deaths: 0, time: 0, best: null as Item | null };
  progress: Progress = { maxFloor: 1, bossKilled: false, saintKilled: false, kingKilled: false, ending: null, descent: 0, hubVisits: 0, pages: [], delivered: [], quest: { ...NEW_QUEST_STATE }, runeZones: [] };
  portal: Portal | null = null;
  /** wares of the traders, rolled anew on every visit to the settlement */
  shop: Record<VendorId, (Item | null)[]> = { hedda: [], oswin: [] };
  /** a paid reforge waiting for the choice (not saved: leaving it means keeping the old affix) */
  forgeOffer: ForgeOffer | null = null;
  readonly rng: { ai: Rng; loot: Rng; combat: Rng; spawn: Rng; rune: Rng; forge: Rng };
  private ids = 1;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    const base = new Rng(this.seed);
    this.rng = { ai: base.fork('ai'), loot: base.fork('loot'), combat: base.fork('combat'), spawn: base.fork('spawn'), rune: base.fork('rune'), forge: base.fork('forge') };
    const h = this.hero;
    h.equipment.weapon = startWeapon();
    h.equipment.shield = startShield();
    h.equipment.lantern = startLantern();
    this.recomputeStats();
    h.hp = h.stats.maxHp;
    h.glut = HERO.glutStart;
    h.potions = HERO.potionsStart;
    trackQuests(this);
  }

  newId(): number {
    return this.ids++;
  }

  get lastFloor(): number {
    return FLOORS.length;
  }

  /** Floor 0 is the settlement "Letzte Flamme". */
  get inHub(): boolean {
    return this.floor === 0;
  }

  recomputeStats(): void {
    const h = this.hero;
    const prevMax = h.stats?.maxHp ?? 0;
    h.stats = computeStats(h.level, h.equipment, h.talents);
    if (prevMax > 0 && h.stats.maxHp !== prevMax) h.hp = Math.max(1, Math.round((h.hp / prevMax) * h.stats.maxHp));
    h.hp = Math.min(h.hp, h.stats.maxHp);
    h.glut = Math.min(h.glut, h.stats.glutMax);
  }

  /**
   * Enter floor `n`. With `portal` (index of a brazier) the hero comes back to that brazier,
   * on the same floor layout they left.
   */
  startFloor(n: number, opts: { portal?: number; descent?: number } = {}): void {
    enterFloor(this, n, opts);
  }

  /** Enter the settlement: no enemies, full health and light, fresh wares. */
  startHub(arrival: HubArrival = 'start'): void {
    enterHub(this, arrival);
  }

  /** Leave the floor through a lit brazier: remember it so the lift can bring the hero back. */
  returnToHub(brazierId: number): void {
    const i = this.objects.filter((o) => o.kind === 'brazier' && !o.arena).findIndex((o) => o.id === brazierId);
    const portal = i >= 0 && !this.inHub ? { floor: this.floor, brazier: i, descent: this.progress.descent } : null;
    this.startHub('portal');
    this.portal = portal;
  }

  /** Take the lift from the settlement down to a reached floor, or back to the remembered brazier. */
  useWaypoint(floor: number, viaPortal = false): void {
    const p = this.portal;
    if (viaPortal && p) this.startFloor(p.floor, { portal: p.brazier, descent: p.descent });
    else this.startFloor(waypointsUpTo(this.progress.maxFloor).filter((w) => w <= floor).pop() ?? 1);
  }

  buy(vendor: VendorId, i: number): TradeResult {
    return buyWare(this, vendor, i);
  }

  buyPotion(): TradeResult {
    return buyPotionFrom(this);
  }

  sell(invIndex: number): number {
    return sellFromInventory(this, invIndex);
  }

  findSpawnPos(cx: number, cy: number, rMin: number, rMax: number, radius: number, tries = 24): { x: number; y: number } | null {
    const rng = this.rng.spawn;
    for (let i = 0; i < tries; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(rMin, rMax);
      const x = cx + Math.sin(a) * r;
      const y = cy + Math.cos(a) * r;
      if (!circleFree(this.map, x, y, radius)) continue;
      if (this.enemies.some((e) => e.alive && dist(e.x, e.y, x, y) < e.def.radius + radius)) continue;
      return { x, y };
    }
    return circleFree(this.map, cx, cy, radius) ? { x: cx, y: cy } : null;
  }

  spawnEnemy(type: EnemyTypeId, x: number, y: number, level: number, elite?: EliteAffixId[]): Enemy {
    const def = ENEMIES[type];
    const e = new Enemy();
    e.id = this.newId();
    e.def = def;
    e.x = e.px = e.homeX = x;
    e.y = e.py = e.homeY = y;
    e.level = level;
    e.maxHp = Math.round(def.hp * Math.pow(SCALING.hp, level - (def.hpLevel ?? 1)));
    e.dmg = def.dmg * Math.pow(SCALING.dmg, level - 1);
    e.xp = def.xp * Math.pow(SCALING.xp, level - 1);
    e.speed = def.speed;
    if (elite && elite.length) {
      e.elite = elite;
      e.maxHp = Math.round(e.maxHp * SCALING.eliteHp);
      e.dmg *= SCALING.eliteDmg;
      e.xp *= SCALING.eliteXp;
      if (elite.includes('flink')) e.speed *= 1.4;
      if (elite.includes('gepanzert')) e.turn = ELITE.armorTurn;
      e.scale = 1.15;
      e.summonT = 4;
      e.bindT = 3;
    }
    e.hp = e.maxHp;
    e.wanderT = this.rng.ai.range(1, 5);
    this.enemies.push(e);
    return e;
  }

  enemyById(id: number): Enemy | undefined {
    for (const e of this.enemies) if (e.id === id) return e;
    return undefined;
  }

  objectById(id: number): WorldObject | undefined {
    return this.objects.find((o) => o.id === id);
  }

  dropById(id: number): Drop | undefined {
    return this.drops.find((d) => d.id === id);
  }

  inLight(x: number, y: number): boolean {
    for (const l of this.lights) if ((x - l.x) ** 2 + (y - l.y) ** 2 <= l.r * l.r) return true;
    return false;
  }

  /** Inside the light of a lit brazier (not the lantern). */
  inBrazierLight(x: number, y: number, r = 6.5): boolean {
    for (const o of this.objects) if (o.kind === 'brazier' && o.active && (x - o.x) ** 2 + (y - o.y) ** 2 <= r * r) return true;
    return false;
  }

  // ---------------------------------------------------------------- commands

  setIntent(i: Intent): void {
    this.intent = i;
  }

  queueSkill(id: SkillId, x: number, y: number, targetId = 0): void {
    if (this.inHub && id !== 'rolle') return;
    this.queued = { id, x, y, targetId, t: this.time };
  }

  drinkPotion(): void {
    usePotion(this);
  }

  noteItem(item: Item): void {
    if (!this.stats.best || itemScore(item) > itemScore(this.stats.best)) this.stats.best = item;
  }

  // ---------------------------------------------------------------- debug

  debugKillAll(): void {
    for (const e of this.enemies) if (e.alive && e.def.behavior !== 'boss') killEnemy(this, e);
  }

  debugLoot(): void {
    const h = this.hero;
    RARITIES.forEach((r: Rarity, i) => {
      const item = generateItem(this.rng.loot, Math.max(1, enemyLevelForFloor(this.floor) + 1), { rarity: r });
      const a = (i / RARITIES.length) * Math.PI * 2 + 0.4;
      dropItem(this, item, h.x + Math.sin(a) * 1.6, h.y + Math.cos(a) * 1.6);
    });
  }

  // ---------------------------------------------------------------- simulation

  /** Start of a step: the current state becomes the "previous" one the renderer interpolates from. */
  private settle(): void {
    const h = this.hero;
    h.px = h.x;
    h.py = h.y;
    h.pfacing = h.facing;
    for (const e of this.enemies) {
      e.px = e.x;
      e.py = e.y;
      e.pfacing = e.facing;
    }
    for (const p of this.projectiles) {
      p.px = p.x;
      p.py = p.y;
    }
    for (const p of this.pickups) {
      p.px = p.x;
      p.py = p.y;
    }
  }

  step(dt: number): void {
    // during hitstop everything stands still – also for the interpolation, or figures would jitter between two steps
    this.settle();
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    this.time += dt;
    if (this.mode === 'play') this.stats.time += dt;
    const h = this.hero;
    // the enemies' flow field: not needed in the settlement
    const tile = Math.floor(h.y) * this.map.w + Math.floor(h.x);
    if (tile !== this.flowTile && !this.layout.hub) {
      this.flowTile = tile;
      this.flow.update(Math.floor(h.x), Math.floor(h.y), 40);
    }
    updateGlut(this, dt);
    updateHero(this, dt);
    updateEnemies(this, dt);
    updateProjectiles(this, dt);
    updateElites(this, dt);
    updatePickups(this, dt);
    for (const o of this.objects) o.t += dt;
    for (const d of this.drops) d.t += dt;
    if (this.enemies.length > 40 && this.time % 2 < dt) this.enemies = this.enemies.filter((e) => e.alive || e.deadT < 4);
    if (this.victoryT > 0) {
      this.victoryT -= dt;
      if (this.victoryT <= 0) endAct(this);
    }
  }

  /** Continue after death at the last lit brazier. */
  respawn(): void {
    const h = this.hero;
    const cp = h.checkpoint ?? this.layout.start;
    h.x = h.px = cp.x;
    h.y = h.py = cp.y;
    h.dead = false;
    h.deadT = 0;
    h.hp = h.stats.maxHp;
    h.glut = Math.max(h.glut, HERO.respawnGlut);
    // the brazier tops the potions up like when it was lit – otherwise a death at the boss (who heals) with empty
    // flasks only leads to the next one (ENTSCHEIDUNGEN 53)
    h.potions = Math.max(h.potions, HERO.potionsBrazier);
    h.action = null;
    h.path = [];
    h.invulnT = 2;
    this.intent = { kind: 'none' };
    this.queued = null;
    this.telegraphs = [];
    this.projectiles = [];
    this.hazards = this.hazards.filter((z) => z.faction === 'hero');
    for (const e of this.enemies) {
      if (!e.alive) continue;
      // the brood and a boss's summons go: the fight starts afresh like the boss himself (ENTSCHEIDUNGEN 75)
      if (e.def.behavior === 'shadow' || (e.packId === -1 && !e.boss)) {
        e.alive = false;
        e.deadT = 10;
        continue;
      }
      e.state = 'idle';
      e.phase = 'none';
      if (dist(e.x, e.y, cp.x, cp.y) < 12) {
        e.x = e.px = e.homeX;
        e.y = e.py = e.homeY;
      }
      if (e.boss) {
        e.hp = e.maxHp;
        e.boss.awake = false;
        e.boss.phase = 1;
        e.boss.caged = true;
        e.boss.waxSpread = 0;
        e.speed = e.def.speed;
        e.x = e.px = e.homeX;
        e.y = e.py = e.homeY;
        for (const o of this.objects) if (o.arena) Object.assign(o, { active: false, primed: false, coldT: 0, snuffed: false });
      }
    }
    this.mode = 'play';
    this.flowTile = -1;
  }

  lootWeights(): Record<Rarity, number> {
    return LOOT.rarityWeights;
  }
}
