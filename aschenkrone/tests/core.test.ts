import { describe, expect, it } from 'vitest';
import { enemyLevelForFloor } from '../src/data/balance';
import { ZONES, actOf, actStart, floorDef, nextAct, waypointsUpTo } from '../src/data/floors';
import { killEnemy } from '../src/game/combat';
import { Game } from '../src/game/game';
import { generateFloor } from '../src/world/dungeonGen';
import { BLOCK, FLOOR, WALL, bfsDistances } from '../src/world/tilemap';

// Act 3, the core: floors 13–16, grown caves and winding tunnels, the throne hall on 16.

const step = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
};

describe('the core (act 3)', () => {
  it('floors 13–16 are the core: only grown chambers, waypoints 13 and 15, the throne hall on 16', () => {
    expect(actStart(3)).toBe(13);
    expect(nextAct(2)).toBe(3);
    expect(nextAct(3)).toBeNull();
    expect(waypointsUpTo(16).filter((w) => w >= 13)).toEqual([13, 15]);
    for (let f = 13; f <= 16; f++) {
      expect(actOf(f)).toBe(3);
      const def = floorDef(f);
      expect(def.index).toBe(f);
      expect(ZONES[def.zone].style).toBe('core');
      for (const seed of [1, 2, 3, 4]) {
        const L = generateFloor(seed, def);
        expect(L.rooms.every((r) => r.cave)).toBe(true);
        expect(!!L.arena).toBe(f === 16);
        expect(!!L.exit).toBe(f !== 16);
        // everything walkable is reachable from the start
        const d = bfsDistances(L.map, Math.floor(L.start.x), Math.floor(L.start.y));
        for (const p of [...L.packs, ...L.braziers, ...(L.exit ? [L.exit] : [])]) {
          let near = false;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) if (d[L.map.idx(Math.floor(p.x) + dx, Math.floor(p.y) + dy)] >= 0) near = true;
          expect(near).toBe(true);
        }
      }
    }
  });

  it('the throne hall is round: its corners are rock, its braziers stand free', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const L = generateFloor(seed, floorDef(16));
      const a = L.arena!;
      for (const [x, y] of [
        [a.x, a.y],
        [a.x + a.w - 1, a.y],
        [a.x, a.y + a.h - 1],
        [a.x + a.w - 1, a.y + a.h - 1],
      ])
        expect(L.map.get(x, y)).toBe(WALL);
      expect(L.arenaBraziers).toHaveLength(4);
      for (const b of L.arenaBraziers)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if (dx || dy) expect(L.map.get(Math.floor(b.x) + dx, Math.floor(b.y) + dy)).not.toBe(WALL);
    }
  });

  it('tunnels wind: few straight rows of rock along their sides', () => {
    // a mine corridor keeps one straight wall for its whole leg; the core has hardly any long straight wall runs
    const runs = (f: number) => {
      let long = 0;
      for (const seed of [1, 2, 3]) {
        const m = generateFloor(seed, floorDef(f)).map;
        for (let y = 1; y < m.h - 1; y++) {
          let run = 0;
          for (let x = 1; x < m.w - 1; x++) {
            const edge = m.get(x, y) === WALL && m.get(x, y + 1) !== WALL;
            run = edge ? run + 1 : 0;
            if (run === 8) long++;
          }
        }
      }
      return long;
    };
    expect(runs(13)).toBeLessThan(runs(5) / 3);
  });

  it('furnishing never cuts anything off, and each theme gets its centrepiece', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 40; seed++)
      for (let f = 13; f <= 16; f++) {
        const L = generateFloor(seed, floorDef(f));
        const d = bfsDistances(L.map, Math.floor(L.start.x), Math.floor(L.start.y));
        for (let i = 0; i < L.map.t.length; i++) if (L.map.t[i] === FLOOR) expect(d[i]).toBeGreaterThanOrEqual(0);
        for (const k of L.decor) kinds.add(k.kind);
        // the solid centrepieces stand on BLOCK tiles
        for (const k of L.decor) if (k.kind === 'sunShard' || k.kind === 'basalt' || k.kind === 'ashFigure') expect(L.map.get(Math.floor(k.x), Math.floor(k.y))).toBe(BLOCK);
        // nothing of the mine or the cathedral down here
        for (const k of L.decor) expect(['beam', 'crate', 'barrel', 'rail', 'pew', 'candelabrum']).not.toContain(k.kind);
      }
    for (const k of ['obsidian', 'basalt', 'emberPool', 'slagRock', 'ashHeap', 'ashFigure', 'fallenBearer', 'sunShard', 'vein']) expect(kinds).toContain(k);
  });

  it('enemies start two levels above the choir and climb one a floor: 20 on floor 13, 23 at the throne', () => {
    expect([12, 13, 14, 16].map(enemyLevelForFloor)).toEqual([17, 20, 21, 23]);
  });

  it('the wax saint’s fall opens the way down to the core', () => {
    const g = new Game(5);
    g.startFloor(12);
    g.god = true;
    for (const e of g.enemies) if (!e.boss) e.alive = false;
    const a = g.layout.arena!;
    g.hero.x = g.hero.px = a.cx + 0.5;
    g.hero.y = g.hero.py = a.cy + 0.5;
    step(g, 1);
    killEnemy(g, g.enemyById(g.bossId)!);
    for (let i = 0; i < 1200 && g.mode === 'play'; i++) g.step(1 / 60);
    expect(g.mode).toBe('victory');
    expect(g.progress.maxFloor).toBeGreaterThanOrEqual(13);
    expect(waypointsUpTo(g.progress.maxFloor)).toContain(13);
  });
});
