export const WALL = 0;
export const FLOOR = 1;
/** Walkable-looking floor occupied by a solid prop (brazier, chest, lift). */
export const BLOCK = 2;

export class TileMap {
  readonly t: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.t = new Uint8Array(w * h);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  idx(x: number, y: number): number {
    return y * this.w + x;
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return WALL;
    return this.t[y * this.w + x];
  }

  set(x: number, y: number, v: number): void {
    if (this.inside(x, y)) this.t[y * this.w + x] = v;
  }

  walkable(x: number, y: number): boolean {
    return this.get(x, y) === FLOOR;
  }

  /** Walkable test for a world position (1 tile = 1 m). */
  walkableAt(px: number, py: number): boolean {
    return this.walkable(Math.floor(px), Math.floor(py));
  }

  isWall(x: number, y: number): boolean {
    return this.get(x, y) === WALL;
  }

  countWalkable(): number {
    let n = 0;
    for (let i = 0; i < this.t.length; i++) if (this.t[i] === FLOOR) n++;
    return n;
  }

  /** Wall tile that touches at least one non-wall tile (8-neighbourhood) – these get rendered. */
  isVisibleWall(x: number, y: number): boolean {
    if (this.get(x, y) !== WALL) return false;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (this.inside(nx, ny) && this.get(nx, ny) !== WALL) return true;
      }
    return false;
  }
}

/** 4-connected BFS distances (in steps) from (sx, sy) over walkable tiles. -1 = unreachable. */
export function bfsDistances(map: TileMap, sx: number, sy: number, passable: (v: number) => boolean = (v) => v === 1): Int32Array {
  const dist = new Int32Array(map.w * map.h).fill(-1);
  if (!passable(map.get(sx, sy))) return dist;
  const q = new Int32Array(map.w * map.h);
  let head = 0;
  let tail = 0;
  const s = map.idx(sx, sy);
  dist[s] = 0;
  q[tail++] = s;
  while (head < tail) {
    const i = q[head++];
    const x = i % map.w;
    const y = (i - x) / map.w;
    const d = dist[i] + 1;
    const n = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ];
    for (const [nx, ny] of n) {
      if (!map.inside(nx, ny)) continue;
      const j = map.idx(nx, ny);
      if (dist[j] >= 0 || !passable(map.t[j])) continue;
      dist[j] = d;
      q[tail++] = j;
    }
  }
  return dist;
}
