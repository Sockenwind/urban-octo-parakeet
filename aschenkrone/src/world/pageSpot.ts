import { Rng, mixSeed } from '../core/rng';
import type { Vec2 } from '../core/math';
import { FLOOR, WALL, type TileMap } from './tilemap';
import { orthWalls, wall8 } from './carve';

/**
 * Where a journal page may lie: preferably a dead end far from the start, otherwise a far room corner.
 * Own random stream, so adding pages never changes the rest of a floor.
 */
export function findPageSpot(
  seed: number,
  floor: number,
  map: TileMap,
  roomMask: Int16Array,
  dist: Int32Array,
  avoid: Vec2[],
): Vec2 | null {
  const rng = new Rng(mixSeed(seed, 'page', floor));
  let maxD = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] > maxD) maxD = dist[i];
  const cands: { x: number; y: number; d: number; w: number }[] = [];
  for (let y = 1; y < map.h - 1; y++)
    for (let x = 1; x < map.w - 1; x++) {
      const i = map.idx(x, y);
      if (map.t[i] !== FLOOR || roomMask[i] === -2 || dist[i] < maxD * 0.4) continue;
      const ow = orthWalls(map, x, y);
      const dead = ow === 3;
      const corner = ow === 2 && wall8(map, x, y) >= 5 && roomMask[i] >= 0;
      if (!dead && !corner) continue;
      if (avoid.some((a) => Math.hypot(a.x - x - 0.5, a.y - y - 0.5) < 3)) continue;
      // the camera looks from +x/+y: a page whose open side faces it is not hidden behind a wall
      const openX = map.get(x + 1, y) !== WALL;
      const openY = map.get(x, y + 1) !== WALL;
      const seen = dead ? openX || openY : openX && openY;
      cands.push({ x, y, d: dist[i], w: (dead ? 3 : 1) * (seen ? 4 : 0.25) });
    }
  if (!cands.length) return null;
  cands.sort((a, b) => b.d - a.d);
  const pool = cands.slice(0, Math.max(6, Math.ceil(cands.length * 0.35)));
  const c = rng.weighted(pool, (p) => p.w);
  return { x: c.x + 0.5, y: c.y + 0.5 };
}
