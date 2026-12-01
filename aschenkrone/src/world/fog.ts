import type { TileMap } from './tilemap';

/** Explored tiles for the minimap. */
export class Fog {
  readonly explored: Uint8Array;
  version = 0;

  constructor(readonly map: TileMap) {
    this.explored = new Uint8Array(map.w * map.h);
  }

  reveal(cx: number, cy: number, r: number): void {
    const map = this.map;
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(map.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(map.h - 1, Math.ceil(cy + r));
    let changed = false;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy > r2) continue;
        const i = y * map.w + x;
        if (!this.explored[i]) {
          this.explored[i] = 1;
          changed = true;
        }
      }
    if (changed) this.version++;
  }

  isExplored(x: number, y: number): boolean {
    if (!this.map.inside(x, y)) return false;
    return this.explored[y * this.map.w + x] === 1;
  }
}
