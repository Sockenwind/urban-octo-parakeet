import { MinHeap } from '../core/heap';
import type { Vec2 } from '../core/math';
import { FLOOR, type TileMap } from './tilemap';

const SQ2 = Math.SQRT2;
const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQ2],
  [-1, 1, SQ2],
  [1, -1, SQ2],
  [-1, -1, SQ2],
];

interface Scratch {
  size: number;
  g: Float32Array;
  came: Int32Array;
  stamp: Uint32Array;
  closed: Uint32Array;
  gen: number;
  heap: MinHeap;
}
let scratch: Scratch | null = null;

function getScratch(n: number): Scratch {
  if (!scratch || scratch.size !== n) {
    scratch = {
      size: n,
      g: new Float32Array(n),
      came: new Int32Array(n),
      stamp: new Uint32Array(n),
      closed: new Uint32Array(n),
      gen: 0,
      heap: new MinHeap(),
    };
  }
  scratch.gen++;
  scratch.heap.clear();
  return scratch;
}

export function canStep(map: TileMap, x: number, y: number, dx: number, dy: number): boolean {
  if (map.get(x + dx, y + dy) !== FLOOR) return false;
  if (dx !== 0 && dy !== 0) {
    if (map.get(x + dx, y) !== FLOOR || map.get(x, y + dy) !== FLOOR) return false;
  }
  return true;
}

/** A* on the tile grid (8 directions, no corner cutting). Returns tile coordinates excluding the start. */
export function findPath(map: TileMap, sx: number, sy: number, tx: number, ty: number, maxExpand = 8000): Vec2[] | null {
  if (!map.walkable(tx, ty) || !map.walkable(sx, sy)) return null;
  if (sx === tx && sy === ty) return [];
  const W = map.w;
  const s = getScratch(W * map.h);
  const start = sy * W + sx;
  const goal = ty * W + tx;
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    return dx + dy + (SQ2 - 2) * Math.min(dx, dy);
  };
  s.g[start] = 0;
  s.stamp[start] = s.gen;
  s.came[start] = -1;
  s.heap.push(start, h(sx, sy));
  let expanded = 0;
  while (s.heap.size > 0) {
    const cur = s.heap.pop();
    if (s.closed[cur] === s.gen) continue;
    s.closed[cur] = s.gen;
    if (cur === goal) break;
    if (++expanded > maxExpand) return null;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    for (const [dx, dy, cost] of DIRS) {
      if (!canStep(map, cx, cy, dx, dy)) continue;
      const nx = cx + dx;
      const ny = cy + dy;
      const ni = ny * W + nx;
      if (s.closed[ni] === s.gen) continue;
      const ng = s.g[cur] + cost;
      if (s.stamp[ni] === s.gen && ng >= s.g[ni]) continue;
      s.stamp[ni] = s.gen;
      s.g[ni] = ng;
      s.came[ni] = cur;
      s.heap.push(ni, ng + h(nx, ny));
    }
  }
  if (s.closed[goal] !== s.gen) return null;
  const out: Vec2[] = [];
  let c = goal;
  while (c !== start && c >= 0) {
    const x = c % W;
    out.push({ x, y: (c - x) / W });
    c = s.came[c];
  }
  out.reverse();
  return out;
}

/**
 * A shot's line from a to b: true only if every tile the segment touches is walkable. Exact (it walks the grid
 * tile by tile), so a shot that passes it cannot graze a pillar's corner that the sampled `clearLine` steps over.
 */
export function clearShot(map: TileMap, ax: number, ay: number, bx: number, by: number): boolean {
  let tx = Math.floor(ax);
  let ty = Math.floor(ay);
  const ex = Math.floor(bx);
  const ey = Math.floor(by);
  const dx = bx - ax;
  const dy = by - ay;
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const ddx = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const ddy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  // distance (as a share of the segment) to the first vertical and horizontal grid line
  let mx = dx !== 0 ? (dx > 0 ? tx + 1 - ax : ax - tx) * ddx : Infinity;
  let my = dy !== 0 ? (dy > 0 ? ty + 1 - ay : ay - ty) * ddy : Infinity;
  for (let n = Math.abs(ex - tx) + Math.abs(ey - ty); n >= 0; n--) {
    if (!map.walkable(tx, ty)) return false;
    if (mx < my) {
      mx += ddx;
      tx += sx;
    } else {
      my += ddy;
      ty += sy;
    }
  }
  return true;
}

/** Line of sight for a circle of radius r moving from a to b. */
export function clearLine(map: TileMap, ax: number, ay: number, bx: number, by: number, r = 0): boolean {
  const len = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(len / 0.2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    if (r <= 0) {
      if (!map.walkableAt(x, y)) return false;
    } else if (
      !map.walkableAt(x - r, y - r) ||
      !map.walkableAt(x + r, y - r) ||
      !map.walkableAt(x - r, y + r) ||
      !map.walkableAt(x + r, y + r)
    )
      return false;
  }
  return true;
}

/** String-pull a tile path into world waypoints. */
export function smoothPath(map: TileMap, fromX: number, fromY: number, tiles: Vec2[], r: number, goal?: Vec2): Vec2[] {
  const pts = tiles.map((t) => ({ x: t.x + 0.5, y: t.y + 0.5 }));
  if (goal && pts.length) pts[pts.length - 1] = { x: goal.x, y: goal.y };
  const out: Vec2[] = [];
  let cx = fromX;
  let cy = fromY;
  let i = 0;
  while (i < pts.length) {
    let best = i;
    for (let j = pts.length - 1; j > i; j--) {
      if (clearLine(map, cx, cy, pts[j].x, pts[j].y, r)) {
        best = j;
        break;
      }
    }
    out.push(pts[best]);
    cx = pts[best].x;
    cy = pts[best].y;
    i = best + 1;
  }
  return out;
}

export function nearestWalkable(map: TileMap, tx: number, ty: number, maxR = 4): Vec2 | null {
  if (map.walkable(tx, ty)) return { x: tx, y: ty };
  for (let r = 1; r <= maxR; r++) {
    let best: Vec2 | null = null;
    let bd = Infinity;
    for (let y = ty - r; y <= ty + r; y++)
      for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (!map.walkable(x, y)) continue;
        const d = (x - tx) ** 2 + (y - ty) ** 2;
        if (d < bd) {
          bd = d;
          best = { x, y };
        }
      }
    if (best) return best;
  }
  return null;
}

/** Dijkstra flow field towards a target tile – shared by all enemies. */
export class FlowField {
  readonly dist: Float32Array;
  private heap = new MinHeap();
  tx = -1;
  ty = -1;

  constructor(readonly map: TileMap) {
    this.dist = new Float32Array(map.w * map.h).fill(Infinity);
  }

  update(tx: number, ty: number, maxDist = 40): void {
    const map = this.map;
    this.tx = tx;
    this.ty = ty;
    this.dist.fill(Infinity);
    if (!map.walkable(tx, ty)) return;
    const W = map.w;
    const s = ty * W + tx;
    this.dist[s] = 0;
    this.heap.clear();
    this.heap.push(s, 0);
    while (this.heap.size > 0) {
      const cur = this.heap.pop();
      const d = this.dist[cur];
      if (d > maxDist) continue;
      const cx = cur % W;
      const cy = (cur - cx) / W;
      for (const [dx, dy, cost] of DIRS) {
        if (!canStep(map, cx, cy, dx, dy)) continue;
        const ni = (cy + dy) * W + cx + dx;
        const nd = d + cost;
        if (nd < this.dist[ni]) {
          this.dist[ni] = nd;
          this.heap.push(ni, nd);
        }
      }
    }
  }

  distAt(px: number, py: number): number {
    const x = Math.floor(px);
    const y = Math.floor(py);
    if (!this.map.inside(x, y)) return Infinity;
    return this.dist[y * this.map.w + x];
  }

  /** Normalised direction towards the target, or null if unreachable. */
  dirAt(px: number, py: number): Vec2 | null {
    const map = this.map;
    const x = Math.floor(px);
    const y = Math.floor(py);
    if (!map.inside(x, y)) return null;
    const here = this.dist[y * map.w + x];
    if (!Number.isFinite(here)) return null;
    let best = here;
    let bx = 0;
    let by = 0;
    for (const [dx, dy] of DIRS) {
      if (!canStep(map, x, y, dx, dy)) continue;
      const d = this.dist[(y + dy) * map.w + x + dx];
      if (d < best) {
        best = d;
        bx = dx;
        by = dy;
      }
    }
    if (bx === 0 && by === 0) {
      if (here === 0) {
        const vx = this.tx + 0.5 - px;
        const vy = this.ty + 0.5 - py;
        const l = Math.hypot(vx, vy) || 1;
        return { x: vx / l, y: vy / l };
      }
      return null;
    }
    // aim at the centre of the next tile so enemies don't scrape along corners
    const vx = x + bx + 0.5 - px;
    const vy = y + by + 0.5 - py;
    const l = Math.hypot(vx, vy) || 1;
    return { x: vx / l, y: vy / l };
  }
}
