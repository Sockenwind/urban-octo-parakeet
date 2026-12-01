import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import { FLOOR, WALL, type TileMap } from './tilemap';
import type { Rect, Room } from './dungeonGen';

const MIN_LEAF = 11;

export function splitBsp(rng: Rng, r: Rect, out: Rect[], depth = 0): void {
  const canH = r.h >= MIN_LEAF * 2;
  const canV = r.w >= MIN_LEAF * 2;
  const big = r.w > 22 || r.h > 22;
  if ((!canH && !canV) || (!big && depth > 2 && rng.chance(0.25))) {
    out.push(r);
    return;
  }
  let vertical: boolean;
  if (canH && canV) vertical = r.w > r.h ? true : r.h > r.w ? false : rng.chance(0.5);
  else vertical = canV;
  if (vertical) {
    const cut = rng.int(MIN_LEAF, r.w - MIN_LEAF);
    splitBsp(rng, { x: r.x, y: r.y, w: cut, h: r.h }, out, depth + 1);
    splitBsp(rng, { x: r.x + cut, y: r.y, w: r.w - cut, h: r.h }, out, depth + 1);
  } else {
    const cut = rng.int(MIN_LEAF, r.h - MIN_LEAF);
    splitBsp(rng, { x: r.x, y: r.y, w: r.w, h: cut }, out, depth + 1);
    splitBsp(rng, { x: r.x, y: r.y + cut, w: r.w, h: r.h - cut }, out, depth + 1);
  }
}

export function carveRect(map: TileMap, r: Rect, roomMask: Int16Array, id: number): void {
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (x <= 0 || y <= 0 || x >= map.w - 1 || y >= map.h - 1) continue;
      map.set(x, y, FLOOR);
      roomMask[map.idx(x, y)] = id;
    }
}

/** Cellular-automaton cave inside a leaf; keeps the largest component. */
export function carveCave(rng: Rng, map: TileMap, leaf: Rect, roomMask: Int16Array, id: number): Room | null {
  const x0 = leaf.x + 1;
  const y0 = leaf.y + 1;
  const w = leaf.w - 2;
  const h = leaf.h - 2;
  let g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = rng.chance(0.44) ? 1 : 0;
  // border of the cave area is solid
  const solid = (x: number, y: number, a: Uint8Array) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : a[y * w + x]);
  for (let it = 0; it < 5; it++) {
    const n = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let c = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) c += solid(x + dx, y + dy, g);
        n[y * w + x] = c >= 5 || (it < 2 && c <= 1) ? 1 : 0;
      }
    g = n;
  }
  // largest open component
  const comp = new Int32Array(w * h).fill(-1);
  let bestId = -1;
  let bestSize = 0;
  let cid = 0;
  for (let i = 0; i < g.length; i++) {
    if (g[i] || comp[i] >= 0) continue;
    const stack = [i];
    comp[i] = cid;
    let size = 0;
    while (stack.length) {
      const c = stack.pop()!;
      size++;
      const cx = c % w;
      const cy = (c - cx) / w;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (g[j] || comp[j] >= 0) continue;
        comp[j] = cid;
        stack.push(j);
      }
    }
    if (size > bestSize) {
      bestSize = size;
      bestId = cid;
    }
    cid++;
  }
  if (bestSize < 25) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const lcx = w / 2;
  const lcy = h / 2;
  let cx = 0;
  let cy = 0;
  let cd = Infinity;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (comp[y * w + x] !== bestId) continue;
      map.set(x0 + x, y0 + y, FLOOR);
      roomMask[map.idx(x0 + x, y0 + y)] = id;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      const d = (x - lcx) ** 2 + (y - lcy) ** 2;
      if (d < cd) {
        cd = d;
        cx = x;
        cy = y;
      }
    }
  return { id, x: x0 + minX, y: y0 + minY, w: maxX - minX + 1, h: maxY - minY + 1, cx: x0 + cx, cy: y0 + cy, cave: true };
}

export interface CorridorLeg {
  tiles: Vec2[];
  horizontal: boolean;
}

export function carveCorridor(map: TileMap, a: Vec2, b: Vec2, width: number, hFirst: boolean, corridorMask: Uint8Array): CorridorLeg[] {
  const legs: CorridorLeg[] = [];
  const off0 = -Math.floor((width - 1) / 2);
  const carveAt = (x: number, y: number, horizontal: boolean) => {
    for (let k = 0; k < width; k++) {
      const tx = horizontal ? x : x + off0 + k;
      const ty = horizontal ? y + off0 + k : y;
      if (tx <= 0 || ty <= 0 || tx >= map.w - 1 || ty >= map.h - 1) continue;
      if (map.get(tx, ty) === WALL) corridorMask[map.idx(tx, ty)] = 1;
      map.set(tx, ty, FLOOR);
    }
  };
  const corner = hFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
  const segs: [Vec2, Vec2, boolean][] = hFirst
    ? [
        [a, corner, true],
        [corner, b, false],
      ]
    : [
        [a, corner, false],
        [corner, b, true],
      ];
  for (const [p, q, horizontal] of segs) {
    const tiles: Vec2[] = [];
    if (horizontal) {
      const s = Math.sign(q.x - p.x) || 1;
      for (let x = p.x; x !== q.x + s; x += s) {
        carveAt(x, p.y, true);
        tiles.push({ x, y: p.y });
      }
    } else {
      const s = Math.sign(q.y - p.y) || 1;
      for (let y = p.y; y !== q.y + s; y += s) {
        carveAt(p.x, y, false);
        tiles.push({ x: p.x, y });
      }
    }
    legs.push({ tiles, horizontal });
  }
  return legs;
}


export function clear3x3(map: TileMap, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.get(x + dx, y + dy) !== FLOOR) return false;
  return true;
}

export function orthWalls(map: TileMap, x: number, y: number): number {
  let n = 0;
  if (map.get(x + 1, y) === WALL) n++;
  if (map.get(x - 1, y) === WALL) n++;
  if (map.get(x, y + 1) === WALL) n++;
  if (map.get(x, y - 1) === WALL) n++;
  return n;
}

export function wall8(map: TileMap, x: number, y: number): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.get(x + dx, y + dy) === WALL) n++;
  return n;
}
