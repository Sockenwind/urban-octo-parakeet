import { mixSeed, Rng } from '../core/rng';
import { dist } from '../core/math';
import { HERO, enemyLevelForFloor } from '../data/balance';
import { ELITE, ELITE_AFFIXES, ENEMIES, type EliteAffixId, type EnemyTypeId } from '../data/enemies';
import { actStart, nextAct, type Act } from '../data/floors';
import { isShaft, SHAFT } from '../data/shafts';
import { HUB } from '../data/hub';
import { rollStock } from '../items/shop';
import { generateFloor } from '../world/dungeonGen';
import { Fog } from '../world/fog';
import { generateHub, hubToWorld } from '../world/hubMap';
import { FlowField, nearestWalkable } from '../world/pathfinding';
import type { WorldObject } from './entities';
import { nextPage } from './journal';
import { NO_SHAFT_FX, enterShaftFloor, planOf, scaleShaftBoss } from './shafts';
import type { Ending, Game, HubArrival } from './game';

// Setting up a place: a floor of the mine or the settlement "Letzte Flamme".

/** Seed for the floors of the current trip down (trip 0 keeps the plain world seed). */
export function floorSeed(g: Game, descent: number): number {
  return descent === 0 ? g.seed : mixSeed(g.seed, 'descent', descent);
}

/**
 * Enter floor `n`. With `portal` (index of a brazier) the hero comes back to that brazier,
 * on the same floor layout they left.
 */
export function enterFloor(g: Game, n: number, opts: { portal?: number; descent?: number } = {}): void {
  g.floor = n;
  const def = planOf(g, n);
  g.plan = def;
  g.layout = generateFloor(floorSeed(g, opts.descent ?? g.progress.descent), def);
  g.portal = null;
  resetLevel(g);
  // the shafts are not part of the way down: no waypoints, their own depth (game/shafts.ts)
  if (isShaft(n)) enterShaftFloor(g, n);
  else {
    g.progress.maxFloor = Math.max(g.progress.maxFloor, n);
    g.mods = [];
    g.shaftFx = NO_SHAFT_FX;
  }
  const h = g.hero;
  placeHero(g, g.layout.start.x, g.layout.start.y, Math.PI * 1.25);

  g.layout.braziers.forEach((b, i) => addObject(g, 'brazier', b.x, b.y, 0.55, i === 0 || i === opts.portal, false));
  g.layout.arenaBraziers.forEach((b) => addObject(g, 'brazier', b.x, b.y, 0.55, false, true));
  g.layout.chests.forEach((c) => addObject(g, 'chest', c.x, c.y, 0.5, false, false));
  if (g.layout.exit) addObject(g, 'exit', g.layout.exit.x, g.layout.exit.y, 0.7, false, false);
  const page = nextPage(g.progress, n);
  if (page !== null && g.layout.page) g.objects.push({ id: g.newId(), kind: 'page', x: g.layout.page.x, y: g.layout.page.y, radius: 0.4, active: false, arena: false, t: 0, page });

  const lvl = enemyLevelForFloor(n);
  const rng = g.rng.spawn;
  g.layout.packs.forEach((p, pi) => {
    let members: { type: EnemyTypeId; elite: boolean }[] = p.members.map((t) => ({ type: t, elite: false }));
    if (p.elite) members.unshift({ type: p.elite, elite: true });
    // the shaft modifier "only elites": a pack is its first members, every one of them an elite
    if (g.shaftFx.elitesOnly) members = members.slice(0, SHAFT.mod.elitesPerPack).map((m) => ({ type: m.type, elite: true }));
    for (const m of members) {
      const pos = g.findSpawnPos(p.x, p.y, 0.6, 2.6, ENEMIES[m.type].radius);
      if (!pos) continue;
      let affixes: EliteAffixId[] | undefined;
      if (m.elite) {
        // the affixes come in floor by floor (ELITE.from), so each one has a moment to be learned
        const count = n === 1 ? 1 : rng.int(1, 2);
        affixes = rng.shuffle(ELITE_AFFIXES.filter((a) => ELITE.from[a] <= n)).slice(0, count);
      }
      const e = g.spawnEnemy(m.type, pos.x, pos.y, lvl, affixes);
      e.packId = pi;
      e.facing = rng.range(0, Math.PI * 2);
    }
  });
  if (g.layout.bossSpawn) {
    const b = g.spawnEnemy(ACT_BOSS[g.act], g.layout.bossSpawn.x, g.layout.bossSpawn.y, lvl);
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
      waxT: 0,
      waxSpread: 0,
    };
    b.facing = Math.PI;
    g.bossId = b.id;
    if (isShaft(n)) scaleShaftBoss(b);
  }
  const back = opts.portal !== undefined ? g.layout.braziers[opts.portal] : undefined;
  if (back) {
    const t = nearestWalkable(g.map, Math.floor(back.x), Math.floor(back.y + 1.4));
    const p = g.findSpawnPos(back.x, back.y + 1.4, 0, 1.2, h.radius) ?? (t && { x: t.x + 0.5, y: t.y + 0.5 });
    if (p) placeHero(g, p.x, p.y, Math.PI);
    g.fog.reveal(back.x, back.y, 8);
  }
  g.fog.reveal(h.x, h.y, 8);
  g.bus.emit('floorStart', { floor: n });
}

/** The boss waiting at the bottom of each act. */
const ACT_BOSS: Record<Act, EnemyTypeId> = { 1: 'grubenvogt', 2: 'wachsheilige', 3: 'erloschener' };

/**
 * The boss of the floor fell (a few seconds ago): the act ends. The pit warden opens the way down to the
 * cathedral, the wax saint the way down to the core – the next act's first waypoint is reachable from the
 * settlement from now on.
 */
export function endAct(g: Game): void {
  const act = g.act;
  g.mode = 'victory';
  if (act === 1) g.progress.bossKilled = true;
  else if (act === 2) g.progress.saintKilled = true;
  else g.progress.kingKilled = true;
  const next = nextAct(act);
  if (next) g.progress.maxFloor = Math.max(g.progress.maxFloor, actStart(next));
  g.bus.emit('victory', { act });
}

/** The knight's choice over the empty throne (after act 3); a later fall of the king lets him choose again. */
export function chooseEnding(g: Game, ending: Ending): void {
  g.progress.ending = ending;
  g.bus.emit('crownChoice', { ending });
}

/** Enter the settlement: no enemies, full health and light, fresh wares. */
export function enterHub(g: Game, arrival: HubArrival = 'start'): void {
  if (arrival !== 'start') g.progress.descent++;
  g.progress.hubVisits++;
  g.floor = 0;
  g.layout = generateHub();
  resetLevel(g);
  const plan = g.layout.hub!;
  const p = arrival === 'lift' ? hubToWorld(HUB.liftArrival.x, HUB.liftArrival.z) : g.layout.start;
  placeHero(g, p.x, p.y, arrival === 'lift' ? Math.PI * 0.15 : Math.PI);
  const lift = g.layout.exit!;
  addObject(g, 'exit', lift.x, lift.y, 0.9, false, false);
  for (const n of plan.npcs) {
    const w = hubToWorld(n.x, n.z);
    g.objects.push({ id: g.newId(), kind: 'npc', x: w.x, y: w.y, radius: 1.3, active: false, arena: false, t: 0, npc: n.id, rot: n.rot });
  }
  const h = g.hero;
  h.hp = h.stats.maxHp;
  h.glut = h.stats.glutMax;
  h.potions = Math.max(h.potions, HERO.potionsBrazier);
  const rng = new Rng(mixSeed(g.seed, 'shop', g.progress.hubVisits));
  g.shop = { hedda: rollStock(rng, 'hedda', h.level), oswin: rollStock(rng, 'oswin', h.level) };
  g.fog.explored.fill(1);
  g.fog.version++;
  g.bus.emit('floorStart', { floor: 0 });
}

/** Continue after death at the last lit brazier. */
export function respawnHero(g: Game): void {
  const h = g.hero;
  const cp = h.checkpoint ?? g.layout.start;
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
  g.intent = { kind: 'none' };
  g.queued = null;
  g.telegraphs = [];
  g.projectiles = [];
  g.hazards = g.hazards.filter((z) => z.faction === 'hero');
  for (const e of g.enemies) {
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
      e.speed = e.def.speed * g.shaftFx.speed;
      e.x = e.px = e.homeX;
      e.y = e.py = e.homeY;
      for (const o of g.objects) if (o.arena) Object.assign(o, { active: false, primed: false, coldT: 0, snuffed: false });
    }
  }
  g.mode = 'play';
  g.flowTile = -1;
}

function resetLevel(g: Game): void {
  g.map = g.layout.map;
  g.fog = new Fog(g.map);
  g.flow = new FlowField(g.map);
  g.flowTile = -1;
  g.enemies = [];
  g.projectiles = [];
  g.objects = [];
  g.drops = [];
  g.pickups = [];
  g.hazards = [];
  g.telegraphs = [];
  g.bossId = 0;
  g.victoryT = -1;
  g.mode = 'play';
  g.intent = { kind: 'none' };
  g.queued = null;
}

function placeHero(g: Game, x: number, y: number, facing: number): void {
  const h = g.hero;
  h.x = h.px = x;
  h.y = h.py = y;
  h.path = [];
  h.pathGoal = null;
  h.action = null;
  h.dead = false;
  h.deadT = 0;
  h.facing = facing;
  h.checkpoint = { x, y };
}

function addObject(g: Game, kind: WorldObject['kind'], x: number, y: number, radius: number, active: boolean, arena: boolean): void {
  g.objects.push({ id: g.newId(), kind, x, y, radius, active, arena, t: 0 });
}
