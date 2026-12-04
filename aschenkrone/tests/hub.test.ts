import { describe, expect, it } from 'vitest';
import { waypointsUpTo } from '../src/data/floors';
import { Game } from '../src/game/game';
import { HUB, NPC_IDS, hubPlan, villagePlan } from '../src/data/hub';
import { generateHub, hubToWorld } from '../src/world/hubMap';
import { bfsDistances, FLOOR } from '../src/world/tilemap';
import { ENEMIES } from '../src/data/enemies';
import { killEnemy } from '../src/game/combat';

/** Is there a walkable tile reachable from the start within `r` metres of (x, y)? */
function reachableNear(d: Int32Array, w: number, x: number, y: number, r: number): boolean {
  for (let ty = Math.floor(y - r); ty <= y + r; ty++)
    for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
      if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r) continue;
      if (tx >= 0 && ty >= 0 && tx < w && d[ty * w + tx] >= 0) return true;
    }
  return false;
}

function stepUntil(g: Game, done: () => boolean, seconds = 15): boolean {
  for (let i = 0; i < seconds * 60; i++) {
    g.step(1 / 60);
    if (done()) return true;
  }
  return false;
}

describe('settlement "Letzte Flamme"', () => {
  it('the hub plan keeps the intro village and adds four figures', () => {
    const v = villagePlan();
    const h = hubPlan();
    expect(h.houses.slice(0, v.houses.length)).toEqual(v.houses);
    expect(h.houses.length).toBeGreaterThan(v.houses.length);
    expect(h.npcs.map((n) => n.id).sort()).toEqual([...NPC_IDS].sort());
    expect(h.folk.length).toBeLessThanOrEqual(v.folk.length);
  });

  it('every figure and the lift can be reached from the start', () => {
    const L = generateHub();
    const s = L.start;
    expect(L.map.get(Math.floor(s.x), Math.floor(s.y))).toBe(FLOOR);
    const d = bfsDistances(L.map, Math.floor(s.x), Math.floor(s.y));
    for (const n of L.hub!.npcs) {
      const p = hubToWorld(n.x, n.z);
      expect(reachableNear(d, L.map.w, p.x, p.y, 1.3 + 1.0), n.id).toBe(true);
    }
    expect(reachableNear(d, L.map.w, L.exit!.x, L.exit!.y, 0.9 + 1.0)).toBe(true);
    const a = hubToWorld(HUB.liftArrival.x, HUB.liftArrival.z);
    expect(d[Math.floor(a.y) * L.map.w + Math.floor(a.x)]).toBeGreaterThanOrEqual(0);
    const fire = hubToWorld(L.hub!.fire.x, L.hub!.fire.z);
    expect(L.map.walkableAt(fire.x, fire.y)).toBe(false);
  });

  it('starts peaceful: no enemies, full health and light, fresh wares', () => {
    const g = new Game(3);
    g.hero.hp = 1;
    g.hero.potions = 0;
    g.startHub();
    expect(g.inHub).toBe(true);
    expect(g.enemies.length).toBe(0);
    expect(g.objects.filter((o) => o.kind === 'npc').length).toBe(4);
    expect(g.objects.filter((o) => o.kind === 'exit').length).toBe(1);
    expect(g.hero.hp).toBe(g.hero.stats.maxHp);
    expect(g.hero.potions).toBe(3);
    expect(g.shop.hedda.length).toBe(8);
    expect(g.shop.oswin.every((it) => it?.slot === 'lantern')).toBe(true);
    g.hero.glut = 10;
    stepUntil(g, () => false, 2);
    expect(g.hero.glut).toBe(g.hero.stats.glutMax);
    g.queueSkill('glutnova', g.hero.x, g.hero.y);
    expect(g.queued).toBeNull();
  });

  it('talking to a figure and using the lift raise events', () => {
    const g = new Game(3);
    g.startHub();
    const talked: string[] = [];
    let lift = 0;
    g.bus.on('npcTalk', (e) => talked.push(e.npc));
    g.bus.on('liftUse', (e) => e.hub && lift++);
    const hedda = g.objects.find((o) => o.npc === 'hedda')!;
    g.setIntent({ kind: 'interact', objId: hedda.id });
    expect(stepUntil(g, () => talked.length > 0)).toBe(true);
    expect(talked).toEqual(['hedda']);
    const exit = g.objects.find((o) => o.kind === 'exit')!;
    g.setIntent({ kind: 'interact', objId: exit.id });
    expect(stepUntil(g, () => lift > 0)).toBe(true);
  });

  it('waypoints lead to reached floors only; every trip down gets new floors', () => {
    const g = new Game(11);
    g.startHub();
    g.useWaypoint(3);
    expect(g.floor).toBe(1);
    const first = Array.from(g.map.t).join('');
    g.startFloor(2);
    expect(g.progress.maxFloor).toBe(2);
    g.startHub('lift');
    expect(g.progress.descent).toBe(1);
    g.useWaypoint(2);
    expect(g.floor).toBe(1); // floor 2 has no waypoint: the lift stops at floor 1
    expect(Array.from(g.map.t).join('')).not.toBe(first);
    g.startFloor(3);
    g.startHub('lift');
    g.useWaypoint(3);
    expect(g.floor).toBe(3);
    expect(waypointsUpTo(6)).toEqual([1, 3, 5]);
  });

  it('a lit brazier leads back to the settlement and the lift back to it', () => {
    const g = new Game(8);
    g.startFloor(2);
    const map = Array.from(g.map.t).join('');
    const b = g.objects.find((o) => o.kind === 'brazier' && o.active)!;
    let asked = 0;
    g.bus.on('brazierUse', () => asked++);
    g.hero.x = g.hero.px = b.x + 1.2;
    g.hero.y = g.hero.py = b.y;
    g.setIntent({ kind: 'interact', objId: b.id });
    expect(stepUntil(g, () => asked > 0)).toBe(true);
    g.returnToHub(b.id);
    expect(g.inHub).toBe(true);
    expect(g.portal).toEqual({ floor: 2, brazier: 0, descent: 0 });
    g.useWaypoint(1, true);
    expect(g.floor).toBe(2);
    expect(Array.from(g.map.t).join('')).toBe(map);
    expect(Math.hypot(g.hero.x - b.x, g.hero.y - b.y)).toBeLessThan(3);
    expect(g.portal).toBeNull();
  });

  it('enemies and chests drop shards that fly to the hero', () => {
    const g = new Game(21);
    g.startFloor(1);
    const h = g.hero;
    let got = 0;
    g.bus.on('shards', (e) => (got += e.amount));
    for (let i = 0; i < 12; i++) {
      const e = g.spawnEnemy('aschling', h.x + 1, h.y, 3, i === 0 ? ['flink'] : undefined);
      killEnemy(g, e);
    }
    expect(g.pickups.some((p) => p.kind === 'shards' && p.value > 0)).toBe(true);
    stepUntil(g, () => !g.pickups.some((p) => p.alive && p.kind === 'shards'), 10);
    expect(got).toBeGreaterThan(0);
    expect(h.shards).toBe(got);
    expect(ENEMIES.aschling).toBeDefined();
  });
});
