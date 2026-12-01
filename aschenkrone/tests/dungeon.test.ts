import { describe, expect, it } from 'vitest';
import { FLOORS } from '../src/data/floors';
import { generateFloor } from '../src/world/dungeonGen';
import { FLOOR, bfsDistances } from '../src/world/tilemap';
import { findPath } from '../src/world/pathfinding';

describe('dungeon generator', () => {
  it('produces connected, well-formed floors for 200 seeds', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const def = FLOORS[seed % FLOORS.length];
      const L = generateFloor(seed, def);
      const map = L.map;
      const sx = Math.floor(L.start.x);
      const sy = Math.floor(L.start.y);
      expect(map.get(sx, sy)).toBe(FLOOR);
      // every walkable tile is reachable from the start
      const d = bfsDistances(map, sx, sy);
      for (let i = 0; i < map.t.length; i++) if (map.t[i] === FLOOR) expect(d[i]).toBeGreaterThanOrEqual(0);
      // border is solid
      for (let i = 0; i < map.w; i++) {
        expect(map.get(i, 0)).not.toBe(FLOOR);
        expect(map.get(i, map.h - 1)).not.toBe(FLOOR);
      }
      expect(L.braziers.length).toBeGreaterThanOrEqual(def.boss ? 1 : def.braziers[0] - 1);
      expect(L.packs.length).toBeGreaterThan(5);
      if (def.boss) {
        expect(L.exit).toBeNull();
        expect(L.arena).not.toBeNull();
        expect(L.arenaBraziers.length).toBe(4);
        const b = L.bossSpawn!;
        expect(map.get(Math.floor(b.x), Math.floor(b.y))).toBe(FLOOR);
        expect(d[map.idx(Math.floor(b.x), Math.floor(b.y))]).toBeGreaterThan(20);
      } else {
        const e = L.exit!;
        // path distance (BFS steps) from start to exit is large
        expect(L.dist[map.idx(Math.floor(e.x), Math.floor(e.y))]).toBeGreaterThan(40);
        // the exit is reachable: some neighbour is walkable and reachable
        const ex = Math.floor(e.x);
        const ey = Math.floor(e.y);
        const neigh = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => d[map.idx(ex + dx, ey + dy)] > 20);
        expect(neigh).toBe(true);
      }
    }
  });

  it('is deterministic per seed', () => {
    const a = generateFloor(42, FLOORS[1]);
    const b = generateFloor(42, FLOORS[1]);
    expect(Array.from(a.map.t)).toEqual(Array.from(b.map.t));
    expect(a.packs.map((p) => p.members.join())).toEqual(b.packs.map((p) => p.members.join()));
  });

  it('allows A* from start to every pack', () => {
    const L = generateFloor(7, FLOORS[0]);
    for (const p of L.packs) {
      const path = findPath(L.map, Math.floor(L.start.x), Math.floor(L.start.y), Math.floor(p.x), Math.floor(p.y));
      expect(path).not.toBeNull();
    }
  });
});
