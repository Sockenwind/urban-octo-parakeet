import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import { FLOOR, WALL, type TileMap } from './tilemap';
import { carveCave, type CorridorLeg } from './carve';
import type { Rect, Room } from './layout';

// The core (act 3): nothing down here was ever built. The sun's heart burnt its way through the rock; its
// chambers are grown by a cellular automaton or melted round, the tunnels between them wind like the paths of
// something hot sinking through stone (KONZEPT 9.1).

/** A chamber inside a BSP leaf: an automaton cave, else a melted round hollow with a ragged edge. */
export function carveCoreChamber(rng: Rng, map: TileMap, leaf: Rect, roomMask: Int16Array, id: number): Room {
  if (leaf.w >= 12 && leaf.h >= 12 && rng.chance(0.5)) {
    const cave = carveCave(rng, map, leaf, roomMask, id);
    if (cave) return cave;
  }
  const rx = Math.max(2.5, (leaf.w - 3) / 2) * rng.range(0.72, 0.95);
  const ry = Math.max(2.5, (leaf.h - 3) / 2) * rng.range(0.72, 0.95);
  const cx = leaf.x + leaf.w / 2;
  const cy = leaf.y + leaf.h / 2;
  return carveBlob(rng, map, cx, cy, rx, ry, roomMask, id);
}

/** A round hollow whose edge wobbles (two sine waves around it), tiles marked as room `id`. */
export function carveBlob(rng: Rng, map: TileMap, cx: number, cy: number, rx: number, ry: number, roomMask: Int16Array, id: number): Room {
  const p1 = rng.range(0, Math.PI * 2);
  const p2 = rng.range(0, Math.PI * 2);
  const a1 = rng.range(0.08, 0.16);
  const a2 = rng.range(0.04, 0.1);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      if (x <= 0 || y <= 0 || x >= map.w - 1 || y >= map.h - 1) continue;
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const a = Math.atan2(dy, dx);
      const edge = 1 + a1 * Math.sin(3 * a + p1) + a2 * Math.sin(5 * a + p2);
      if (dx * dx + dy * dy > edge * edge) continue;
      map.set(x, y, FLOOR);
      roomMask[map.idx(x, y)] = id;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  return { id, x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, cx: Math.floor(cx), cy: Math.floor(cy), cave: true };
}

/**
 * A winding tunnel from `a` to `b`: each step turns a little at random but never more than about 60° away
 * from the goal, and the tunnel breathes between two and three tiles wide.
 */
export function carveTunnel(rng: Rng, map: TileMap, a: Vec2, b: Vec2, corridorMask: Uint8Array): CorridorLeg[] {
  const tiles: Vec2[] = [];
  let x = a.x + 0.5;
  let y = a.y + 0.5;
  let wobble = 0;
  let r = rng.range(0.9, 1.5);
  const limit = (Math.abs(b.x - a.x) + Math.abs(b.y - a.y)) * 3 + 20;
  for (let step = 0; step < limit; step++) {
    const gx = b.x + 0.5 - x;
    const gy = b.y + 0.5 - y;
    const d = Math.hypot(gx, gy);
    if (d < 1) break;
    wobble = Math.max(-1.05, Math.min(1.05, wobble + rng.range(-0.45, 0.45)));
    // close to the goal the tunnel heads straight in
    const turn = wobble * Math.min(1, d / 6);
    const ang = Math.atan2(gy, gx) + turn;
    x += Math.cos(ang) * 0.8;
    y += Math.sin(ang) * 0.8;
    r = Math.max(0.85, Math.min(1.6, r + rng.range(-0.15, 0.15)));
    carveDisc(map, x, y, r, corridorMask);
    tiles.push({ x: Math.floor(x), y: Math.floor(y) });
  }
  return [{ tiles, horizontal: false }];
}

function carveDisc(map: TileMap, x: number, y: number, r: number, corridorMask: Uint8Array): void {
  for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++)
    for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      if (tx <= 0 || ty <= 0 || tx >= map.w - 1 || ty >= map.h - 1) continue;
      if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r) continue;
      if (map.get(tx, ty) === WALL) corridorMask[map.idx(tx, ty)] = 1;
      map.set(tx, ty, FLOOR);
    }
}

/**
 * Melt the edges: rock with at least five open neighbours becomes open too, twice. This rounds off the
 * corners where tunnels meet chambers. It only ever opens tiles, so nothing gets cut off.
 */
export function meltEdges(map: TileMap, passes = 2): void {
  for (let it = 0; it < passes; it++) {
    const open: number[] = [];
    for (let y = 2; y < map.h - 2; y++)
      for (let x = 2; x < map.w - 2; x++) {
        if (map.get(x, y) !== WALL) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.get(x + dx, y + dy) === FLOOR) n++;
        if (n >= 5) open.push(map.idx(x, y));
      }
    for (const i of open) map.t[i] = FLOOR;
  }
}
