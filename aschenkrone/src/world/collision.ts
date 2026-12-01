import { FLOOR, type TileMap } from './tilemap';

function resolve(map: TileMap, p: { x: number; y: number }, r: number): void {
  const x0 = Math.floor(p.x - r - 1);
  const x1 = Math.floor(p.x + r + 1);
  const y0 = Math.floor(p.y - r - 1);
  const y1 = Math.floor(p.y + r + 1);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      if (map.get(tx, ty) === FLOOR) continue;
      const cx = Math.max(tx, Math.min(p.x, tx + 1));
      const cy = Math.max(ty, Math.min(p.y, ty + 1));
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const push = r - d;
        p.x += (dx / d) * push;
        p.y += (dy / d) * push;
      } else {
        // centre inside the tile: push out along the shortest axis
        const left = p.x - tx;
        const right = tx + 1 - p.x;
        const up = p.y - ty;
        const down = ty + 1 - p.y;
        const m = Math.min(left, right, up, down);
        if (m === left) p.x = tx - r;
        else if (m === right) p.x = tx + 1 + r;
        else if (m === up) p.y = ty - r;
        else p.y = ty + 1 + r;
      }
    }
}

/** Move a circle by (dx, dy) and slide along blocked tiles. Returns the new position. */
export function moveCircle(map: TileMap, x: number, y: number, dx: number, dy: number, r: number): { x: number; y: number } {
  const p = { x, y };
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len / (r * 0.9)));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    p.x += sx;
    resolve(map, p, r);
    p.y += sy;
    resolve(map, p, r);
  }
  return p;
}

/** True if a circle of radius r at (x, y) overlaps no blocked tile. */
export function circleFree(map: TileMap, x: number, y: number, r: number): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      if (map.get(tx, ty) === FLOOR) continue;
      const cx = Math.max(tx, Math.min(x, tx + 1));
      const cy = Math.max(ty, Math.min(y, ty + 1));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return false;
    }
  return true;
}
