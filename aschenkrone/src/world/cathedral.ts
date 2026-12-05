import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import type { RoomTheme } from '../data/floors';
import type { Decor, Rect, Room } from './dungeonGen';
import { BLOCK, FLOOR, WALL, type TileMap } from './tilemap';
import { carveRect, clear3x3 } from './carve';
import { awayFrom } from './rooms';

// Act 2, the sunken sun cathedral (KONZEPT 13: "symmetrische Räume (BSP), Säulenhallen"): rooms with odd sizes,
// so every room has a middle axis, and everything in them – niches, columns, pews, tombs, windows – mirrored
// across it. The mine's rooms are rough and random; these were built.

const odd = (n: number) => (n % 2 ? n : n - 1);

/** A room of odd width and height, centred in its BSP leaf, with chamfered corners and mirrored wall niches. */
export function carveCathedralRoom(rng: Rng, map: TileMap, leaf: Rect, roomMask: Int16Array, id: number): Room {
  const maxW = odd(Math.min(17, leaf.w - 4));
  const maxH = odd(Math.min(17, leaf.h - 4));
  const rw = Math.max(5, odd(rng.int(Math.min(7, maxW), maxW)));
  const rh = Math.max(5, odd(rng.int(Math.min(7, maxH), maxH)));
  const rx = leaf.x + Math.floor((leaf.w - rw) / 2);
  const ry = leaf.y + Math.floor((leaf.h - rh) / 2);
  const room: Room = { id, x: rx, y: ry, w: rw, h: rh, cx: rx + (rw - 1) / 2, cy: ry + (rh - 1) / 2, cave: false };
  carveRect(map, room, roomMask, id);
  // chamfered corners (corridors may open them again – that is fine)
  if (rw >= 9 && rh >= 9)
    for (const [x, y] of [
      [rx, ry],
      [rx + rw - 1, ry],
      [rx, ry + rh - 1],
      [rx + rw - 1, ry + rh - 1],
    ]) {
      map.set(x, y, WALL);
      roomMask[map.idx(x, y)] = -1;
    }
  // niches for statues in the long walls: one tile deep, at ±4, ±8 … from the middle (BLOCK: the statue stands there)
  if (rng.chance(0.65)) {
    const horizontal = rw >= rh;
    const half = ((horizontal ? rw : rh) - 1) / 2;
    for (let k = 4; k <= half - 2; k += 4)
      for (const s of [-1, 1])
        for (const side of [-1, 1]) {
          const x = horizontal ? room.cx + s * k : side < 0 ? rx - 1 : rx + rw;
          const y = horizontal ? (side < 0 ? ry - 1 : ry + rh) : room.cy + s * k;
          if (x <= 1 || y <= 1 || x >= map.w - 2 || y >= map.h - 2) continue;
          map.set(x, y, BLOCK);
          roomMask[map.idx(x, y)] = id;
        }
  }
  return room;
}

/** Is (x, y) a statue niche of room r (a BLOCK tile of the room just outside its rectangle)? */
function isNiche(map: TileMap, roomMask: Int16Array, r: Room, x: number, y: number): boolean {
  const inside = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  return !inside && map.get(x, y) === BLOCK && roomMask[map.idx(x, y)] === r.id;
}

/**
 * Solid furnishings (BLOCK tiles plus their decor): column rows in naves, pews on both sides of a middle aisle,
 * rows of sarcophagi. Each piece keeps a ring of open floor around it and the gaps between pieces are two tiles
 * or more, so rooms never get cut in two and even the bell bearers fit through. Returns the columns.
 */
export function placeCathedralBlocks(map: TileMap, rooms: Room[], themes: RoomTheme[], roomMask: Int16Array, avoid: Vec2[], decor: Decor[]): Vec2[] {
  const columns: Vec2[] = [];
  const free = (r: Room, x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0 - 1; y <= y1 + 1; y++)
      for (let x = x0 - 1; x <= x1 + 1; x++) if (map.get(x, y) !== FLOOR || roomMask[map.idx(x, y)] !== r.id) return false;
    return !avoid.some((p) => p.x > x0 - 2 && p.x < x1 + 3 && p.y > y0 - 2 && p.y < y1 + 3);
  };
  const block = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map.set(x, y, BLOCK);
  };
  for (const r of rooms) {
    const t = themes[r.id];
    const horizontal = r.w >= r.h;
    // along: position on the long axis; across: on the short one. at() turns them into tiles.
    const L = horizontal ? r.w : r.h;
    const S = horizontal ? r.h : r.w;
    const l0 = horizontal ? r.x : r.y;
    const s0 = horizontal ? r.y : r.x;
    const lc = horizontal ? r.cx : r.cy;
    const sc = horizontal ? r.cy : r.cx;
    const at = (l: number, s: number): Vec2 => (horizontal ? { x: l, y: s } : { x: s, y: l });
    const piece = (la: number, sa: number, lb: number, sb: number): boolean => {
      const a = at(la, sa);
      const b = at(lb, sb);
      const x0 = Math.min(a.x, b.x);
      const x1 = Math.max(a.x, b.x);
      const y0 = Math.min(a.y, b.y);
      const y1 = Math.max(a.y, b.y);
      if (!free(r, x0, y0, x1, y1)) return false;
      block(x0, y0, x1, y1);
      return true;
    };
    // positions on the long axis, mirrored around the middle: lc, lc ± step, …
    const mirrored = (step: number, margin: number, withMiddle: boolean): number[] => {
      const out: number[] = withMiddle ? [lc] : [];
      for (let k = withMiddle ? step : step / 2; lc - k >= l0 + margin; k += step) out.push(lc - k, lc + k);
      return out.filter((v) => Number.isInteger(v));
    };
    if (t === 'nave' && S >= 9 && L >= 11) {
      // two rows of columns, two tiles off the long walls
      for (const l of mirrored(3, 2, true))
        for (const s of [s0 + 2, s0 + S - 3])
          if (piece(l, s, l, s)) {
            const p = at(l, s);
            columns.push({ x: p.x + 0.5, y: p.y + 0.5 });
          }
    } else if (t === 'pews' && S >= 9 && L >= 11) {
      // the altar stands at the far end (west or north, the side the camera looks at); pews face it
      const altar = at(l0, sc);
      decor.push({ kind: 'altar', x: altar.x + 0.5 + (horizontal ? -0.22 : 0), y: altar.y + 0.5 + (horizontal ? 0 : -0.22), rot: horizontal ? awayFrom(-1, 0) : awayFrom(0, -1), s: 1, v: 0 });
      const len = (S - 7) / 2;
      for (let l = l0 + 4; l <= l0 + L - 3; l += 3)
        for (const side of [-1, 1]) {
          const sa = side < 0 ? s0 + 2 : sc + 2;
          const sb = sa + len - 1;
          if (!piece(l, sa, l, sb)) continue;
          for (let s = sa; s <= sb; s++) {
            const p = at(l, s);
            // end boards: bit 1 at the pew's local −x, bit 2 at +x (local +x runs along −s in wide rooms)
            const v = (s === sa ? (horizontal ? 2 : 1) : 0) | (s === sb ? (horizontal ? 1 : 2) : 0);
            decor.push({ kind: 'pew', x: p.x + 0.5, y: p.y + 0.5, rot: horizontal ? Math.PI / 2 : 0, s: 1, v });
          }
        }
    } else if (t === 'tombs' && S >= 7 && L >= 9) {
      // sarcophagi three tiles long across the room: one row in the middle, two in big crypts
      const rows = S >= 13 ? [sc - 3, sc + 3] : [sc];
      for (const l of mirrored(3, 3, true))
        for (const s of rows) {
          if (!piece(l, s - 1, l, s + 1)) continue;
          const p = at(l, s);
          decor.push({ kind: 'sarcophagus', x: p.x + 0.5, y: p.y + 0.5, rot: horizontal ? 0 : Math.PI / 2, s: 1, v: (l + s) % 3 });
        }
    }
    // statues in the niches
    for (let y = r.y - 1; y <= r.y + r.h; y++)
      for (let x = r.x - 1; x <= r.x + r.w; x++) {
        if (!isNiche(map, roomMask, r, x, y)) continue;
        const dx = x < r.x ? -1 : x >= r.x + r.w ? 1 : 0;
        const dy = y < r.y ? -1 : y >= r.y + r.h ? 1 : 0;
        decor.push({ kind: 'statue', x: x + 0.5 + dx * 0.1, y: y + 0.5 + dy * 0.1, rot: awayFrom(dx, dy), s: 1, v: Math.abs(x + y) % 2 });
      }
  }
  return columns;
}

const WINDOW_ODDS: Partial<Record<RoomTheme, number>> = { glass: 1, nave: 0.8, pews: 0.6, chapel: 0.5, plain: 0.3, wax: 0.25, tombs: 0 };

/**
 * The loose furnishings of the cathedral: stained-glass windows in the walls (mirrored pairs share a colour),
 * candelabra in the corners, wax pools and candle clusters, glass shards, rubble in the arcades.
 */
export function cathedralDecor(rng: Rng, map: TileMap, rooms: Room[], themes: RoomTheme[], roomMask: Int16Array, corridorMask: Uint8Array, startTile: Vec2, out: Decor[]): void {
  const taken = (x: number, y: number, r: number) => out.some((d) => Math.hypot(d.x - x, d.y - y) < r);
  const floorAt = (x: number, y: number) => map.get(x, y) === FLOOR && Math.hypot(x - startTile.x, y - startTile.y) > 2;
  for (const r of rooms) {
    const t = themes[r.id];
    // windows: wall tiles at 2 mod 4 from the middle along each wall, the colour mirrored
    if (rng.chance(WINDOW_ODDS[t] ?? 0.3)) {
      const broken = t === 'glass' ? 0.5 : 0.15;
      const walls: [number, number, number, number, number][] = [];
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        const k = Math.abs(x - r.cx);
        if (k % 4 !== 2 && !(r.w <= r.h && k === 0)) continue;
        walls.push([x, r.y - 1, 0, -1, k], [x, r.y + r.h, 0, 1, k]);
      }
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
        const k = Math.abs(y - r.cy);
        if (k % 4 !== 2 && !(r.h < r.w && k === 0)) continue;
        walls.push([r.x - 1, y, -1, 0, k], [r.x + r.w, y, 1, 0, k]);
      }
      const colour = new Map<number, number>();
      for (const [x, y, dx, dy, k] of walls) {
        if (map.get(x, y) !== WALL || map.get(x - dx, y - dy) !== FLOOR || map.get(x + dy, y + dx) !== WALL || map.get(x - dy, y - dx) !== WALL) continue;
        if (!colour.has(k)) colour.set(k, rng.chance(broken) ? 3 : rng.int(0, 2));
        out.push({ kind: 'window', x: x + 0.5 - dx * 0.52, y: y + 0.5 - dy * 0.52, rot: awayFrom(dx, dy), s: 1, v: colour.get(k)! });
      }
    }
    // candelabra in the four inner corners
    if (t !== 'tombs' && r.w >= 9 && r.h >= 9 && rng.chance(t === 'plain' ? 0.4 : 0.8)) {
      for (const [x, y] of [
        [r.x + 1, r.y + 1],
        [r.x + r.w - 2, r.y + 1],
        [r.x + 1, r.y + r.h - 2],
        [r.x + r.w - 2, r.y + r.h - 2],
      ])
        if (floorAt(x, y) && clear3x3(map, x, y)) out.push({ kind: 'candelabrum', x: x + 0.5, y: y + 0.5, rot: 0, s: 1, v: 0 });
    }
    // scattered things, mirrored across the middle axis
    const scatter = (kind: Decor['kind'], n: number, minGap: number, s: [number, number], v: [number, number]) => {
      for (let i = 0; i < n * 3 && n > 0; i++) {
        const x = rng.int(r.x + 1, Math.floor(r.cx) - 1);
        const y = rng.int(r.y + 1, r.y + r.h - 2);
        const fx = rng.range(-0.3, 0.3);
        const fy = rng.range(-0.3, 0.3);
        const mx = 2 * r.cx - x;
        if (!floorAt(x, y) || !floorAt(mx, y) || taken(x + 0.5, y + 0.5, minGap)) continue;
        const rot = rng.range(0, Math.PI * 2);
        const sc = rng.range(s[0], s[1]);
        const vv = rng.int(v[0], v[1]);
        out.push({ kind, x: x + 0.5 + fx, y: y + 0.5 + fy, rot, s: sc, v: vv });
        out.push({ kind, x: mx + 0.5 - fx, y: y + 0.5 + fy, rot: -rot, s: sc, v: vv });
        n--;
      }
    };
    if (t === 'wax') {
      scatter('waxPool', rng.int(2, 4), 2.2, [0.8, 1.5], [0, 2]);
      scatter('candles', rng.int(3, 5), 1.6, [1, 1], [2, 4]);
    } else if (t === 'glass') scatter('shards', rng.int(3, 5), 1.8, [0.8, 1.3], [0, 2]);
    else if (t === 'tombs') scatter('candles', rng.int(2, 3), 2, [1, 1], [1, 3]);
    else if (t === 'chapel') scatter('candles', rng.int(2, 3), 1.6, [1, 1], [2, 4]);
    else if (t === 'plain' || t === 'nave') {
      if (rng.chance(0.5)) scatter('waxPool', 1, 3, [0.6, 1], [0, 2]);
      scatter('rubble', rng.int(0, 2), 2, [0.6, 1.1], [0, 3]);
    }
  }
  // arcades: now and then rubble or a toppled candle stand
  for (let y = 1; y < map.h - 1; y++)
    for (let x = 1; x < map.w - 1; x++) {
      const i = map.idx(x, y);
      if (!corridorMask[i] || roomMask[i] >= 0 || map.t[i] !== FLOOR) continue;
      if (rng.chance(0.02) && !taken(x + 0.5, y + 0.5, 3)) out.push({ kind: 'rubble', x: x + 0.5, y: y + 0.5, rot: rng.range(0, Math.PI * 2), s: rng.range(0.6, 1.1), v: rng.int(0, 3) });
      else if (rng.chance(0.006) && !taken(x + 0.5, y + 0.5, 4)) out.push({ kind: 'waxPool', x: x + 0.5, y: y + 0.5, rot: rng.range(0, Math.PI * 2), s: rng.range(0.5, 0.8), v: rng.int(0, 2) });
    }
}
