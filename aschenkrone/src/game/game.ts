import { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { dist } from '../core/math';
import { HERO, LOOT, SCALING, enemyLevelForFloor, type GlutState } from '../data/balance';
import { ELITE_AFFIXES, ENEMIES, type EliteAffixId, type EnemyTypeId } from '../data/enemies';
import { floorDef, FLOORS } from '../data/floors';
import type { SkillId } from '../data/skills';
import { generateItem, itemScore, startLantern, startWeapon } from '../items/itemGen';
import { computeStats } from '../items/stats';
import type { Item, Rarity } from '../items/types';
import { RARITIES } from '../items/types';
import { circleFree } from '../world/collision';
import { generateFloor, type FloorLayout } from '../world/dungeonGen';
import { Fog } from '../world/fog';
import { FlowField } from '../world/pathfinding';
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
import { killEnemy } from './combat';

export type GameMode = 'play' | 'dead' | 'exit' | 'victory';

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
  readonly rng: { ai: Rng; loot: Rng; combat: Rng; spawn: Rng };
  private ids = 1;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    const base = new Rng(this.seed);
    this.rng = { ai: base.fork('ai'), loot: base.fork('loot'), combat: base.fork('combat'), spawn: base.fork('spawn') };
    const h = this.hero;
    h.equipment.weapon = startWeapon();
    h.equipment.lantern = startLantern();
    this.recomputeStats();
    h.hp = h.stats.maxHp;
    h.glut = HERO.glutStart;
    h.potions = HERO.potionsStart;
  }

  newId(): number {
    return this.ids++;
  }

  get lastFloor(): number {
    return FLOORS.length;
  }

  recomputeStats(): void {
    const h = this.hero;
    const prevMax = h.stats?.maxHp ?? 0;
    h.stats = computeStats(h.level, h.equipment);
    if (prevMax > 0 && h.stats.maxHp !== prevMax) h.hp = Math.max(1, Math.round((h.hp / prevMax) * h.stats.maxHp));
    h.hp = Math.min(h.hp, h.stats.maxHp);
    h.glut = Math.min(h.glut, h.stats.glutMax);
  }

  startFloor(n: number): void {
    this.floor = n;
    const def = floorDef(n);
    this.layout = generateFloor(this.seed, def);
    this.map = this.layout.map;
    this.fog = new Fog(this.map);
    this.flow = new FlowField(this.map);
    this.flowTile = -1;
    this.enemies = [];
    this.projectiles = [];
    this.objects = [];
    this.drops = [];
    this.pickups = [];
    this.hazards = [];
    this.telegraphs = [];
    this.bossId = 0;
    this.victoryT = -1;
    this.mode = 'play';
    this.intent = { kind: 'none' };
    this.queued = null;
    const h = this.hero;
    h.x = h.px = this.layout.start.x;
    h.y = h.py = this.layout.start.y;
    h.path = [];
    h.pathGoal = null;
    h.action = null;
    h.dead = false;
    h.facing = Math.PI * 1.25;
    h.checkpoint = { x: h.x, y: h.y };

    this.layout.braziers.forEach((b, i) => this.addObject('brazier', b.x, b.y, 0.55, i === 0, false));
    this.layout.arenaBraziers.forEach((b) => this.addObject('brazier', b.x, b.y, 0.55, false, true));
    this.layout.chests.forEach((c) => this.addObject('chest', c.x, c.y, 0.5, false, false));
    if (this.layout.exit) this.addObject('exit', this.layout.exit.x, this.layout.exit.y, 0.7, false, false);

    const lvl = enemyLevelForFloor(n);
    const rng = this.rng.spawn;
    this.layout.packs.forEach((p, pi) => {
      const members: { type: EnemyTypeId; elite: boolean }[] = p.members.map((t) => ({ type: t, elite: false }));
      if (p.elite) members.unshift({ type: p.elite, elite: true });
      for (const m of members) {
        const pos = this.findSpawnPos(p.x, p.y, 0.6, 2.6, ENEMIES[m.type].radius);
        if (!pos) continue;
        let affixes: EliteAffixId[] | undefined;
        if (m.elite) {
          const count = n === 1 ? 1 : rng.int(1, 2);
          affixes = rng.shuffle([...ELITE_AFFIXES]).slice(0, count);
        }
        const e = this.spawnEnemy(m.type, pos.x, pos.y, lvl, affixes);
        e.packId = pi;
        e.facing = rng.range(0, Math.PI * 2);
      }
    });
    if (this.layout.bossSpawn) {
      const b = this.spawnEnemy('grubenvogt', this.layout.bossSpawn.x, this.layout.bossSpawn.y, lvl);
      b.boss = {
        phase: 1,
        move: 'hammer',
        awake: false,
        summonT: 0,
        summonsLeft: 0,
        chargeDirX: 0,
        chargeDirY: 0,
        chargeLeft: 0,
        caged: true,
      };
      b.facing = Math.PI;
      this.bossId = b.id;
    }
    this.fog.reveal(h.x, h.y, 8);
    this.bus.emit('floorStart', { floor: n });
  }

  private addObject(kind: WorldObject['kind'], x: number, y: number, radius: number, active: boolean, arena: boolean): void {
    this.objects.push({ id: this.newId(), kind, x, y, radius, active, arena, t: 0 });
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
    const boss = def.behavior === 'boss';
    e.maxHp = Math.round(boss ? def.hp : def.hp * Math.pow(SCALING.hp, level - 1));
    e.dmg = def.dmg * Math.pow(SCALING.dmg, level - 1);
    e.xp = def.xp * Math.pow(SCALING.xp, level - 1);
    e.speed = def.speed;
    if (elite && elite.length) {
      e.elite = elite;
      e.maxHp = Math.round(e.maxHp * SCALING.eliteHp);
      e.dmg *= SCALING.eliteDmg;
      e.xp *= SCALING.eliteXp;
      if (elite.includes('flink')) e.speed *= 1.4;
      e.summonT = 4;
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

  step(dt: number): void {
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }
    this.time += dt;
    if (this.mode === 'play') this.stats.time += dt;
    const h = this.hero;
    h.px = h.x;
    h.py = h.y;
    for (const e of this.enemies) {
      e.px = e.x;
      e.py = e.y;
    }
    for (const p of this.projectiles) {
      p.px = p.x;
      p.py = p.y;
    }
    for (const p of this.pickups) {
      p.px = p.x;
      p.py = p.y;
    }
    const tile = Math.floor(h.y) * this.map.w + Math.floor(h.x);
    if (tile !== this.flowTile) {
      this.flowTile = tile;
      this.flow.update(Math.floor(h.x), Math.floor(h.y), 40);
    }
    updateGlut(this, dt);
    updateHero(this, dt);
    updateEnemies(this, dt);
    updateProjectiles(this, dt);
    updatePickups(this, dt);
    for (const o of this.objects) o.t += dt;
    for (const d of this.drops) d.t += dt;
    if (this.enemies.length > 40 && this.time % 2 < dt) this.enemies = this.enemies.filter((e) => e.alive || e.deadT < 4);
    if (this.victoryT > 0) {
      this.victoryT -= dt;
      if (this.victoryT <= 0) {
        this.mode = 'victory';
        this.bus.emit('victory', {});
      }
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
      if (e.def.behavior === 'shadow') {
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
        e.speed = e.def.speed;
        e.x = e.px = e.homeX;
        e.y = e.py = e.homeY;
        for (const o of this.objects) if (o.arena) o.active = false;
      }
    }
    this.mode = 'play';
    this.flowTile = -1;
  }

  lootWeights(): Record<Rarity, number> {
    return LOOT.rarityWeights;
  }
}
