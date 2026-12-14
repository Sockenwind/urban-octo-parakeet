import { describe, expect, it } from 'vitest';
import { enemyLevelForFloor } from '../src/data/balance';
import { FLOORS, ZONES } from '../src/data/floors';
import { SHAFT, SHAFT_START, shaftDef, shaftFloor, shaftModCount, shaftMods } from '../src/data/shafts';
import { killEnemy } from '../src/game/combat';
import { Game } from '../src/game/game';
import { applyPortal, applySave, makeSave, parseSave } from '../src/game/save';
import { NO_SHAFT_FX, moreLoot, shaftFx, shaftsOpen, startShaftRun } from '../src/game/shafts';
import type { ShaftModId } from '../src/data/shafts';
import { GLUT, LOOT } from '../src/data/balance';
import { generateFloor } from '../src/world/dungeonGen';
import { ENEMIES } from '../src/data/enemies';

// V12: the Glutschächte below the throne – runs of endless floors that mix the acts, a boss every fifth floor,
// their own depth and time.

const step = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
};

/** A knight who broke the crown, in the settlement. */
function broken(seed = 3): Game {
  const g = new Game(seed);
  g.progress.maxFloor = 16;
  g.progress.kingKilled = true;
  g.progress.ending = 'broken';
  g.startHub('lift');
  return g;
}

describe('the Glutschächte (V12)', () => {
  it('open once the crown is chosen, worn or broken', () => {
    const g = new Game(1);
    expect(shaftsOpen(g)).toBe(false);
    g.progress.ending = 'worn';
    expect(shaftsOpen(g)).toBe(true);
    g.progress.ending = 'broken';
    expect(shaftsOpen(g)).toBe(true);
  });

  it('every floor of a run is fixed by it; the zones mix the acts, every fifth floor holds a boss in his arena', () => {
    expect(SHAFT_START).toBe(FLOORS.length + 1);
    expect(shaftDef(9, 2, 3)).toEqual(shaftDef(9, 2, 3));
    const acts = new Set<number>();
    for (let d = 1; d <= 30; d++) {
      const def = shaftDef(9, 2, d);
      expect(def.index).toBe(shaftFloor(d));
      expect(def.boss).toBe(d % SHAFT.bossEvery === 0);
      expect(def.waypoint).toBe(false);
      if (def.boss) expect(['sohle', 'chor', 'herz']).toContain(def.zone);
      acts.add(ZONES[def.zone].act);
    }
    expect(acts.size).toBe(3);
    // another run, other floors
    expect([1, 2, 3, 4, 6].map((d) => shaftDef(9, 3, d).zone)).not.toEqual([1, 2, 3, 4, 6].map((d) => shaftDef(9, 2, d).zone));
  });

  it('the modifiers stack up with the depth, none twice', () => {
    expect([1, 3, 4, 8, 12, 40].map(shaftModCount)).toEqual([1, 1, 2, 3, 4, 4]);
    for (const d of [1, 4, 13]) {
      const m = shaftMods(5, 1, d);
      expect(m.length).toBe(shaftModCount(d));
      expect(new Set(m).size).toBe(m.length);
    }
  });

  it('enemies start at the level of the core’s first floor and climb one a floor', () => {
    expect(enemyLevelForFloor(13)).toBe(20);
    expect([1, 2, 5, 10].map((d) => enemyLevelForFloor(shaftFloor(d)))).toEqual([20, 21, 24, 29]);
  });

  it('every shaft floor can be built: a lift down on ordinary floors, an arena and a boss on every fifth', () => {
    for (const run of [1, 2]) {
      for (let d = 1; d <= 15; d++) {
        const def = shaftDef(42, run, d);
        const L = generateFloor(1000 + d, def);
        expect(L.zone).toBe(def.zone);
        if (def.boss) expect(L.bossSpawn && L.arena).toBeTruthy();
        else expect(L.exit).not.toBeNull();
      }
    }
  });

  it('a run starts on the first shaft floor: no waypoint, no page, its depth and time count', () => {
    const g = broken();
    const depths: number[] = [];
    g.bus.on('shaftDepth', (e) => depths.push(e.depth));
    startShaftRun(g);
    expect(g.floor).toBe(SHAFT_START);
    expect(g.inShaft).toBe(true);
    expect(g.progress.maxFloor).toBe(16);
    expect(g.progress.shaft).toMatchObject({ run: 1, depth: 1, best: 1 });
    expect(g.objects.some((o) => o.kind === 'page')).toBe(false);
    expect(g.mods.length).toBe(1);
    expect(g.enemies.every((e) => e.level === 20)).toBe(true);
    for (const e of g.enemies) e.alive = false;
    step(g, 2);
    g.startFloor(g.floor + 1);
    expect(depths).toEqual([1, 2]);
    expect(g.progress.shaft.time).toBeGreaterThan(1.9);
    // going home and setting off again starts a new run from the top
    g.startHub('lift');
    startShaftRun(g);
    expect(g.progress.shaft).toMatchObject({ run: 2, depth: 1, best: 2 });
  });

  it('a boss in the shafts ends no act: the lift down rises where he stood', () => {
    const g = broken();
    startShaftRun(g);
    g.progress.shaft.depth = 4;
    g.startFloor(shaftFloor(5));
    const boss = g.enemyById(g.bossId)!;
    expect(boss.boss).toBeTruthy();
    expect(g.objects.some((o) => o.kind === 'exit')).toBe(false);
    let victory = 0;
    let down = 0;
    g.bus.on('victory', () => victory++);
    g.bus.on('shaftBoss', () => down++);
    g.god = true;
    killEnemy(g, boss);
    step(g, 5);
    expect(victory).toBe(0);
    expect(down).toBe(1);
    expect(g.mode).toBe('play');
    expect(g.objects.some((o) => o.kind === 'exit')).toBe(true);
    expect(g.progress.shaft.bosses).toBe(1);
  });

  it('the bosses are evened out: the pit warden lasts no longer in the shafts than the Extinguished', () => {
    const lives: Record<string, number> = {};
    for (let run = 1; run < 30 && Object.keys(lives).length < 3; run++) {
      const g = broken(run);
      g.progress.shaft.run = run;
      g.startFloor(shaftFloor(5));
      const b = g.enemyById(g.bossId)!;
      lives[b.def.id] = b.maxHp;
    }
    expect(Object.keys(lives).sort()).toEqual(['erloschener', 'grubenvogt', 'wachsheilige']);
    const ref = lives.erloschener;
    expect(lives.grubenvogt / ref).toBeGreaterThan(0.8);
    expect(lives.grubenvogt / ref).toBeLessThan(1.2);
    expect(lives.wachsheilige / ref).toBeGreaterThan(0.8);
    expect(lives.wachsheilige / ref).toBeLessThan(1.2);
  });

  it('glass angels and bell carriers hit softer in the shafts than on the cathedral’s floors', () => {
    const g = broken();
    const above = g.spawnEnemy('glasengel', 0, 0, 20).dmg;
    startShaftRun(g);
    const below = g.spawnEnemy('glasengel', 0, 0, 20).dmg / g.shaftFx.dmg;
    expect(below / above).toBeCloseTo(SHAFT.foeScale.glasengel!.dmg);
    expect(g.spawnEnemy('aschling', 0, 0, 20).dmg / g.shaftFx.dmg).toBeCloseTo(ENEMIES.aschling.dmg * Math.pow(1.15, 19));
  });

  it('the save keeps the shafts and a way back into the current run', () => {
    const g = broken();
    startShaftRun(g);
    g.startFloor(shaftFloor(2));
    g.progress.shaft.clock = 95;
    const brazier = g.objects.find((o) => o.kind === 'brazier' && !o.arena)!;
    g.returnToHub(brazier.id);
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    expect(s.progress.shaft).toMatchObject({ run: 1, depth: 2, best: 2, clock: 95 });
    expect(s.portal?.floor).toBe(shaftFloor(2));
    const g2 = new Game(s.seed);
    applySave(g2, s);
    g2.startHub();
    applyPortal(g2, s);
    g2.useWaypoint(0, true);
    expect(g2.floor).toBe(shaftFloor(2));
    expect(g2.layout.zone).toBe(g.plan.zone);
    // a save from before the shafts
    const old = JSON.parse(JSON.stringify(makeSave(g)));
    delete old.progress.shaft;
    expect(parseSave(old)!.progress.shaft).toEqual({ run: 0, depth: 0, time: 0, clock: 0, best: 0, bosses: 0 });
    expect(parseSave(old)!.portal).toBeNull();
    // the worn crown opens the shafts too, so its way back stays (ENTSCHEIDUNGEN 78)
    const worn = JSON.parse(JSON.stringify(makeSave(g)));
    worn.progress.ending = 'worn';
    expect(parseSave(worn)!.portal?.floor).toBe(shaftFloor(2));
    worn.progress.ending = null;
    expect(parseSave(worn)!.portal).toBeNull();
  });

  it('modifiers on the enemies: tougher, fiercer, swifter – only on shaft floors', () => {
    const g = broken();
    g.startFloor(16);
    const plain = g.spawnEnemy('gefallener', 0, 0, 30);
    g.shaftFx = shaftFx(['tough', 'fierce', 'swift'], 1);
    const hard = g.spawnEnemy('gefallener', 0, 0, 30);
    expect(hard.maxHp / plain.maxHp).toBeCloseTo(SHAFT.mod.tough, 2);
    expect(hard.dmg / plain.dmg).toBeCloseTo(SHAFT.mod.fierce, 5);
    expect(hard.speed / plain.speed).toBeCloseTo(SHAFT.mod.swift, 5);
    g.startFloor(15);
    expect(g.shaftFx).toBe(NO_SHAFT_FX);
  });

  /** A run whose first floor carries modifier `m`. */
  const runWith = (g: Game, m: ShaftModId) => {
    for (let run = 1; run < 200; run++) if (shaftMods(g.seed, run, 1).includes(m)) return run - 1;
    throw new Error('no run with ' + m);
  };

  it('only elites: every pack is two elites', () => {
    const g = broken();
    g.progress.shaft.run = runWith(g, 'elitesOnly');
    startShaftRun(g);
    expect(g.mods).toContain('elitesOnly');
    const packs = new Map<number, number>();
    for (const e of g.enemies) {
      expect(e.elite?.length).toBeGreaterThan(0);
      packs.set(e.packId, (packs.get(e.packId) ?? 0) + 1);
    }
    expect(Math.max(...packs.values())).toBeLessThanOrEqual(SHAFT.mod.elitesPerPack);
  });

  it('greedy glut, dim light, cold braziers and the brood nest work on the lantern', () => {
    const g = broken();
    g.startFloor(15);
    for (const e of g.enemies) e.alive = false;
    const h = g.hero;
    const far = () => {
      // away from every brazier
      const t = g.layout.dist.reduce((best, d, i) => (d > g.layout.dist[best] ? i : best), 0);
      h.x = h.px = (t % g.map.w) + 0.5;
      h.y = h.py = Math.floor(t / g.map.w) + 0.5;
    };
    far();
    const drop = () => {
      h.glut = 80;
      step(g, 1);
      return 80 - h.glut;
    };
    const base = drop();
    const lantern = g.lantern;
    g.shaftFx = shaftFx(['glutDecay', 'dim', 'cold', 'brood'], 1);
    expect(drop()).toBeCloseTo(base * SHAFT.mod.glutDecay, 1);
    h.glut = 80;
    step(g, 0.1);
    expect(lantern - g.lantern).toBeCloseTo(SHAFT.mod.dim, 1);
    // in the dark the brood comes twice as often
    h.glut = 0;
    g.shadowT = 0;
    g.step(1 / 60);
    expect(g.shadowT).toBeCloseTo((GLUT.shadowEveryDark * h.stats.shadowMult) / SHAFT.mod.brood, 2);
    // a brazier lit gives glow, but no flasks
    const o = g.objects.find((q) => q.kind === 'brazier' && !q.active && !q.arena)!;
    h.x = h.px = o.x + 1;
    h.y = h.py = o.y;
    h.potions = 0;
    g.setIntent({ kind: 'interact', objId: o.id });
    for (let i = 0; i < 3 * 60 && !o.active; i++) g.step(1 / 60);
    expect(o.active).toBe(true);
    expect(h.potions).toBe(0);
  });

  it('the loot grows with depth and modifiers, rare finds too', () => {
    const shallow = shaftFx(['tough'], 1);
    const deep = shaftFx(['tough', 'fierce', 'swift', 'dim'], 12);
    expect(shallow.loot).toBeCloseTo(1 + SHAFT.lootPerDepth + SHAFT.lootPerMod, 5);
    expect(deep.loot).toBeGreaterThan(shallow.loot + 1);
    expect(deep.weights.rare / LOOT.rarityWeights.rare).toBeGreaterThan(1.5);
    expect(shaftFx([], 200).weights.rare / LOOT.rarityWeights.rare).toBe(SHAFT.rareMax);
    const g = broken();
    g.shaftFx = deep;
    let n = 0;
    for (let i = 0; i < 2000; i++) n += moreLoot(g, 1);
    expect(n / 2000).toBeCloseTo(deep.loot, 1);
  });
});
