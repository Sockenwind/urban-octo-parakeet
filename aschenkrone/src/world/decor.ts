import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import { FLOOR, WALL, type TileMap } from './tilemap';
import type { Decor, DecorKind } from './dungeonGen';
import { orthWalls, wall8, type CorridorLeg } from './carve';

export function placeDecor(rng: Rng, map: TileMap, roomMask: Int16Array, corridorMask: Uint8Array, legs: CorridorLeg[], startTile: Vec2): Decor[] {
  const out: Decor[] = [];
  const N = map.w;
  const near = (kind: DecorKind, x: number, y: number, r: number) =>
    out.some((d) => d.kind === kind && Math.hypot(d.x - x, d.y - y) < r);
  const nearStart = (x: number, y: number) => Math.hypot(x - startTile.x - 0.5, y - startTile.y - 0.5) < 2.2;

  // rails along some corridor legs
  for (const leg of legs) {
    if (leg.tiles.length < 5 || !rng.chance(0.45)) continue;
    for (const t of leg.tiles) {
      const i = map.idx(t.x, t.y);
      if (!corridorMask[i] || roomMask[i] >= 0 || map.t[i] !== FLOOR) continue;
      out.push({ kind: 'rail', x: t.x + 0.5, y: t.y + 0.5, rot: leg.horizontal ? Math.PI / 2 : 0, s: 1, v: 0 });
    }
  }

  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      if (map.get(x, y) !== FLOOR) continue;
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (nearStart(cx, cy)) continue;
      const inRoom = roomMask[map.idx(x, y)] >= 0;
      const ow = orthWalls(map, x, y);
      const w8 = wall8(map, x, y);

      // support beams on straight wall runs
      for (const [dx, dy] of dirs) {
        if (map.get(x + dx, y + dy) !== WALL) continue;
        const px = -dy;
        const py = dx;
        const straight =
          map.get(x + px, y + py) === FLOOR &&
          map.get(x - px, y - py) === FLOOR &&
          map.get(x + px + dx, y + py + dy) === WALL &&
          map.get(x - px + dx, y - py + dy) === WALL;
        if (straight && rng.chance(0.2) && !near('beam', cx, cy, 4.2)) {
          out.push({ kind: 'beam', x: cx + dx * 0.42, y: cy + dy * 0.42, rot: Math.atan2(-dx, -dy), s: 1, v: rng.int(0, 2) });
        }
      }

      if (w8 >= 3 && ow >= 1 && rng.chance(0.22) && !near('crystal', cx, cy, 2.5)) {
        let ax = 0;
        let ay = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.get(x + dx, y + dy) === WALL) {
            ax += dx;
            ay += dy;
          }
        const l = Math.hypot(ax, ay) || 1;
        out.push({ kind: 'crystal', x: cx + (ax / l) * 0.28, y: cy + (ay / l) * 0.28, rot: rng.range(0, Math.PI * 2), s: rng.range(0.7, 1.25), v: rng.int(0, 3) });
        continue;
      }
      if (ow === 3 && rng.chance(0.6)) {
        out.push({ kind: 'bones', x: cx, y: cy, rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
        continue;
      }
      if (inRoom && ow >= 1 && rng.chance(0.045)) {
        const [dx, dy] = dirs.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL)!;
        const kind: DecorKind = rng.chance(0.5) ? 'barrel' : 'crate';
        out.push({ kind, x: cx + dx * 0.22, y: cy + dy * 0.22, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.1), v: rng.int(0, 2) });
        continue;
      }
      if (inRoom && ow >= 1 && rng.chance(0.022) && !near('candles', cx, cy, 6)) {
        const [dx, dy] = dirs.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL)!;
        out.push({ kind: 'candles', x: cx + dx * 0.3, y: cy + dy * 0.3, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.int(2, 4) });
        continue;
      }
      if (rng.chance(roomMask[map.idx(x, y)] >= 0 ? 0.018 : 0.03)) {
        out.push({ kind: 'rubble', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.6, 1.2), v: rng.int(0, 3) });
      }
    }
  return out;
}
