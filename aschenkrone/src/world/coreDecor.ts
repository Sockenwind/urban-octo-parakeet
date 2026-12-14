import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import type { RoomTheme } from '../data/floors';
import { BLOCK, FLOOR, WALL, type TileMap } from './tilemap';
import { clear3x3, orthWalls, wall8 } from './carve';
import { awayFrom } from './rooms';
import type { Decor, Room } from './layout';

// Furnishing the core (act 3). Each room theme has its centrepiece: a splinter of the sun in the ember
// rooms, basalt columns among the black glass, people turned to ash, lantern bearers who got this far.
// Then small things by tile: glass blades at the walls, glowing veins, pools of glut, slag, ash.

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

interface CoreOdds {
  spike: number;
  vein: number;
  pool: number;
  slag: number;
  ash: number;
  bones: number;
}

type Place = 'plain' | 'obsidian' | 'embers' | 'ashfall' | 'fallen' | 'tunnel' | 'arena';

const ODDS: Record<Place, CoreOdds> = {
  plain: { spike: 0.1, vein: 0.03, pool: 0.006, slag: 0.03, ash: 0.03, bones: 0.004 },
  obsidian: { spike: 0.32, vein: 0.02, pool: 0.003, slag: 0.02, ash: 0.02, bones: 0.004 },
  embers: { spike: 0.06, vein: 0.12, pool: 0.03, slag: 0.06, ash: 0.01, bones: 0.004 },
  ashfall: { spike: 0.05, vein: 0.02, pool: 0, slag: 0.015, ash: 0.12, bones: 0.012 },
  fallen: { spike: 0.08, vein: 0.03, pool: 0.004, slag: 0.02, ash: 0.05, bones: 0.03 },
  tunnel: { spike: 0.07, vein: 0.03, pool: 0.004, slag: 0.02, ash: 0.03, bones: 0.003 },
  // the throne hall stays open for the fight: glass at the edge, a little ash, no pools
  arena: { spike: 0.14, vein: 0.03, pool: 0, slag: 0.01, ash: 0.03, bones: 0 },
};

const placeOf = (t: RoomTheme | null, rid: number): Place => {
  if (rid === -2) return 'arena';
  if (t === null) return 'tunnel';
  return t === 'obsidian' || t === 'embers' || t === 'ashfall' || t === 'fallen' ? t : 'plain';
};

/**
 * Furnish the core. Centrepieces that stand in the way (sun splinters, basalt, ash figures) become BLOCK tiles,
 * but only where all eight neighbours stay open or in a corner whose open sides meet, so nothing gets cut off;
 * and never within 2.5 m of anything in `avoid` (start, exit, braziers, chests, packs, the page).
 */
export function coreDecor(rng: Rng, map: TileMap, rooms: Room[], themes: RoomTheme[], roomMask: Int16Array, startTile: Vec2, avoid: Vec2[], out: Decor[]): void {
  const N = map.w;
  const near = (kind: Decor['kind'], x: number, y: number, r: number) => out.some((d) => d.kind === kind && Math.hypot(d.x - x, d.y - y) < r);
  const nearAny = (x: number, y: number, r: number) => out.some((d) => Math.hypot(d.x - x, d.y - y) < r);
  const kept = (x: number, y: number) =>
    Math.hypot(x - startTile.x, y - startTile.y) < 2.5 || avoid.some((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < 2.5);
  const tilesOf = (r: Room, test: (x: number, y: number) => boolean) => {
    const res: Vec2[] = [];
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) if (roomMask[map.idx(x, y)] === r.id && map.get(x, y) === FLOOR && !kept(x, y) && test(x, y)) res.push({ x, y });
    return res;
  };
  const wallSide = (x: number, y: number) => DIRS.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL) ?? null;
  // a straight wall on exactly one side, the other seven neighbours open
  const againstWall = (x: number, y: number) => {
    if (orthWalls(map, x, y) !== 1 || wall8(map, x, y) !== 3) return false;
    const [dx, dy] = wallSide(x, y)!;
    // the three walls must be that side's run (the tile and both its diagonals), all else open floor
    if (map.get(x + dx - dy, y + dy + dx) !== WALL || map.get(x + dx + dy, y + dy - dx) !== WALL) return false;
    let open = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if ((ox || oy) && map.get(x + ox, y + oy) === FLOOR) open++;
    return open === 5;
  };
  // a corner whose two open sides are perpendicular, with the inner diagonal open
  const openCorner = (x: number, y: number) => {
    if (orthWalls(map, x, y) !== 2 || wall8(map, x, y) < 4) return false;
    const ox = map.get(x + 1, y) === FLOOR ? 1 : map.get(x - 1, y) === FLOOR ? -1 : 0;
    const oy = map.get(x, y + 1) === FLOOR ? 1 : map.get(x, y - 1) === FLOOR ? -1 : 0;
    return !!ox && !!oy && map.get(x + ox, y + oy) === FLOOR;
  };

  // ---- centrepieces
  for (const r of rooms) {
    const t = themes[r.id];
    if (t === 'embers') {
      const c = tilesOf(r, (x, y) => clear3x3(map, x, y));
      c.sort((a, b) => Math.hypot(a.x - r.cx, a.y - r.cy) - Math.hypot(b.x - r.cx, b.y - r.cy));
      const p = c[0];
      if (p) {
        map.set(p.x, p.y, BLOCK);
        out.push({ kind: 'sunShard', x: p.x + 0.5, y: p.y + 0.5, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.int(0, 2) });
      }
    } else if (t === 'obsidian') {
      for (const p of rng.shuffle(tilesOf(r, openCorner)).slice(0, rng.int(1, 2))) {
        if (near('basalt', p.x + 0.5, p.y + 0.5, 3) || !openCorner(p.x, p.y)) continue;
        map.set(p.x, p.y, BLOCK);
        out.push({ kind: 'basalt', x: p.x + 0.5, y: p.y + 0.5, rot: rng.range(0, Math.PI * 2), s: rng.range(0.9, 1.1), v: rng.int(0, 2) });
      }
    } else if (t === 'ashfall') {
      // caught where they stood: against a wall, or out in the open
      let n = 0;
      for (const p of rng.shuffle(tilesOf(r, (x, y) => againstWall(x, y) || clear3x3(map, x, y)))) {
        if (n >= 3) break;
        if (near('ashFigure', p.x + 0.5, p.y + 0.5, 3) || !(againstWall(p.x, p.y) || clear3x3(map, p.x, p.y))) continue;
        const d = wallSide(p.x, p.y);
        map.set(p.x, p.y, BLOCK);
        const rot = d ? awayFrom(d[0], d[1]) + rng.range(-0.4, 0.4) : rng.range(0, Math.PI * 2);
        out.push({ kind: 'ashFigure', x: p.x + 0.5 + (d ? d[0] * 0.15 : 0), y: p.y + 0.5 + (d ? d[1] * 0.15 : 0), rot, s: rng.range(0.92, 1.05), v: rng.int(0, 2) });
        n++;
      }
    } else if (t === 'fallen') {
      // they lie where they fell: one sits against the wall, the others on the open floor (low, nothing blocks)
      const wall = rng.shuffle(tilesOf(r, againstWall))[0];
      if (wall) {
        const [dx, dy] = wallSide(wall.x, wall.y)!;
        out.push({ kind: 'fallenBearer', x: wall.x + 0.5 + dx * 0.22, y: wall.y + 0.5 + dy * 0.22, rot: awayFrom(dx, dy), s: 1, v: 1 });
      }
      for (const p of rng.shuffle(tilesOf(r, (x, y) => clear3x3(map, x, y))).slice(0, 6)) {
        if (nearAny(p.x + 0.5, p.y + 0.5, 2.5)) continue;
        if (out.filter((d) => d.kind === 'fallenBearer' && roomMask[map.idx(Math.floor(d.x), Math.floor(d.y))] === r.id).length >= 3) break;
        out.push({ kind: 'fallenBearer', x: p.x + 0.5, y: p.y + 0.5, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.chance(0.6) ? 0 : 2 });
      }
    }
  }

  // ---- small things by tile
  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      if (map.get(x, y) !== FLOOR) continue;
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (Math.hypot(x - startTile.x, y - startTile.y) < 2.2 || nearAny(cx, cy, 1.0)) continue;
      const rid = roomMask[map.idx(x, y)];
      const o = ODDS[placeOf(rid >= 0 ? themes[rid] : null, rid)];
      const ow = orthWalls(map, x, y);
      const w8 = wall8(map, x, y);

      // glowing veins in straight stretches of wall
      for (const [dx, dy] of DIRS) {
        if (map.get(x + dx, y + dy) !== WALL) continue;
        const px = -dy;
        const py = dx;
        const straight =
          map.get(x + px, y + py) === FLOOR && map.get(x - px, y - py) === FLOOR && map.get(x + px + dx, y + py + dy) === WALL && map.get(x - px + dx, y - py + dy) === WALL;
        if (straight && rng.chance(o.vein) && !near('vein', cx, cy, 2.6))
          out.push({ kind: 'vein', x: cx + dx * 0.49, y: cy + dy * 0.49, rot: awayFrom(dx, dy), s: rng.range(1.0, 1.4), v: rng.int(10, 12) });
      }

      if (w8 >= 3 && ow >= 1 && rng.chance(o.spike) && !near('obsidian', cx, cy, 2.2)) {
        let ax = 0;
        let ay = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if ((dx || dy) && map.get(x + dx, y + dy) === WALL) {
              ax += dx;
              ay += dy;
            }
        const l = Math.hypot(ax, ay) || 1;
        out.push({ kind: 'obsidian', x: cx + (ax / l) * 0.25, y: cy + (ay / l) * 0.25, rot: rng.range(0, Math.PI * 2), s: rng.range(1.0, 1.4), v: rng.int(0, 2) });
        continue;
      }
      if (clear3x3(map, x, y) && rng.chance(o.pool) && !near('emberPool', cx, cy, 5)) {
        out.push({ kind: 'emberPool', x: cx, y: cy, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.int(0, 2) });
        continue;
      }
      if (ow >= 1 && rng.chance(o.slag) && !near('slagRock', cx, cy, 2)) {
        out.push({ kind: 'slagRock', x: cx + rng.range(-0.2, 0.2), y: cy + rng.range(-0.2, 0.2), rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.2), v: rng.chance(0.2) ? 2 : rng.int(0, 1) });
        continue;
      }
      if (rng.chance(o.ash) && !near('ashHeap', cx, cy, 2.2)) {
        const d = wallSide(x, y);
        out.push({ kind: 'ashHeap', x: cx + (d ? d[0] * 0.3 : 0), y: cy + (d ? d[1] * 0.3 : 0), rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.2), v: rng.int(0, 2) });
        continue;
      }
      if (rng.chance(o.bones)) out.push({ kind: 'bones', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
    }
}
