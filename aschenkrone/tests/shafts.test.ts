import { describe, expect, it } from 'vitest';
import { enemyLevelForFloor } from '../src/data/balance';
import { FLOORS, ZONES } from '../src/data/floors';
import { SHAFT, SHAFT_START, shaftDef, shaftFloor, shaftModCount, shaftMods } from '../src/data/shafts';
import { killEnemy } from '../src/game/combat';
import { Game } from '../src/game/game';
import { applyPortal, applySave, makeSave, parseSave } from '../src/game/save';
import { shaftsOpen, startShaftRun } from '../src/game/shafts';
import { generateFloor } from '../src/world/dungeonGen';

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
  it('open only once the crown is broken', () => {
    const g = new Game(1);
    expect(shaftsOpen(g)).toBe(false);
    g.progress.ending = 'worn';
    expect(shaftsOpen(g)).toBe(false);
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

  it('enemies start two levels above the throne and climb two a floor', () => {
    expect(enemyLevelForFloor(16)).toBe(23);
    expect([1, 2, 5, 10].map((d) => enemyLevelForFloor(shaftFloor(d)))).toEqual([25, 27, 33, 43]);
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
    expect(g.enemies.every((e) => e.level === 25)).toBe(true);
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
  });
});
