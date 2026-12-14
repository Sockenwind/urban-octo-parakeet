import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import { ZONES, type FloorDef, type RoomTheme } from '../data/floors';
import type { Decor, Room } from './dungeonGen';
import { BLOCK, FLOOR, WALL, type TileMap } from './tilemap';
import { clear3x3, orthWalls, wall8 } from './carve';

/** Themes that need straight walls and a rectangular floor. */
const RECT_ONLY: RoomTheme[] = ['storage', 'camp', 'chapel', 'carts', 'pillars'];
const CAVE_THEMES: RoomTheme[] = ['grotto', 'collapsed', 'ossuary', 'plain'];

/** Themes that need a room of at least [short side, long side] tiles (pillar grids, column rows, pews, tombs). */
const MIN_SIZE: Partial<Record<RoomTheme, [number, number]>> = { pillars: [8, 8], nave: [9, 11], pews: [9, 11], tombs: [7, 7] };
const tooSmall = (t: RoomTheme, r: Room) => {
  const m = MIN_SIZE[t];
  return !!m && (Math.min(r.w, r.h) < m[0] || Math.max(r.w, r.h) < m[1]);
};

/** Pick how each room is furnished. The start room stays plain, caves only get cave-like themes. */
export function assignThemes(rng: Rng, def: FloorDef, rooms: Room[], startRoom: number): RoomTheme[] {
  const entries = Object.entries(ZONES[def.zone].themes) as [RoomTheme, number][];
  return rooms.map((r) => {
    if (r.id === startRoom) return 'plain';
    let t = rng.weighted(entries, (e) => e[1])[0];
    if (r.cave && RECT_ONLY.includes(t)) t = rng.pick(CAVE_THEMES.filter((c) => entries.some((e) => e[0] === c)).concat('plain'));
    if (tooSmall(t, r)) {
      const rest = entries.filter((e) => !tooSmall(e[0], r) && e[0] !== 'plain');
      t = rest.length ? rng.weighted(rest, (e) => e[1])[0] : 'plain';
    }
    return t;
  });
}

/**
 * Stone pillars on a 3-tile grid inside pillar halls. Each pillar keeps all eight neighbours
 * open, so the room never gets cut in two. They are BLOCK tiles (solid, drawn like walls).
 */
export function placePillars(map: TileMap, rooms: Room[], themes: RoomTheme[], roomMask: Int16Array, avoid: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const r of rooms) {
    if (themes[r.id] !== 'pillars') continue;
    const ox = r.x + 2 + Math.floor(((r.w - 5) % 3) / 2);
    const oy = r.y + 2 + Math.floor(((r.h - 5) % 3) / 2);
    for (let y = oy; y <= r.y + r.h - 3; y += 3)
      for (let x = ox; x <= r.x + r.w - 3; x += 3) {
        if (roomMask[map.idx(x, y)] !== r.id || !clear3x3(map, x, y)) continue;
        if (avoid.some((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < 2.6)) continue;
        map.set(x, y, BLOCK);
        out.push({ x: x + 0.5, y: y + 0.5 });
      }
  }
  return out;
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function wallDir(map: TileMap, x: number, y: number): [number, number] | null {
  return DIRS.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL) ?? null;
}

/** Facing for things standing against a wall in direction (dx, dy): local +z points into the room. */
export function awayFrom(dx: number, dy: number): number {
  return Math.atan2(-dx, -dy);
}

function freeTiles(map: TileMap, r: Room, roomMask: Int16Array, test: (x: number, y: number) => boolean): Vec2[] {
  const out: Vec2[] = [];
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) if (roomMask[map.idx(x, y)] === r.id && map.get(x, y) === FLOOR && test(x, y)) out.push({ x, y });
  return out;
}

/** One-off centrepieces per room theme: altar, fire pit, cart rails, fallen beams, large crystals. */
export function themeCentrepieces(rng: Rng, map: TileMap, rooms: Room[], themes: RoomTheme[], roomMask: Int16Array, out: Decor[]): void {
  for (const r of rooms) {
    const t = themes[r.id];
    if (t === 'chapel') {
      // altar against the wall closest to the middle of the room's north side
      const c = freeTiles(map, r, roomMask, (x, y) => orthWalls(map, x, y) === 1 && wall8(map, x, y) === 3 && map.get(x, y - 1) === WALL);
      c.sort((a, b) => Math.abs(a.x - r.cx) - Math.abs(b.x - r.cx));
      const p = c[0];
      if (p) out.push({ kind: 'altar', x: p.x + 0.5, y: p.y + 0.5 - 0.22, rot: awayFrom(0, -1), s: 1, v: 0 });
    } else if (t === 'camp') {
      const c = freeTiles(map, r, roomMask, (x, y) => clear3x3(map, x, y));
      c.sort((a, b) => Math.hypot(a.x - r.cx, a.y - r.cy) - Math.hypot(b.x - r.cx, b.y - r.cy));
      const p = c[0];
      if (p) out.push({ kind: 'firepit', x: p.x + 0.5, y: p.y + 0.5, rot: rng.range(0, Math.PI * 2), s: 1, v: 0 });
    } else if (t === 'carts') {
      const horizontal = r.w >= r.h;
      const tiles: Vec2[] = [];
      if (horizontal) for (let x = r.x; x < r.x + r.w; x++) tiles.push({ x, y: r.cy });
      else for (let y = r.y; y < r.y + r.h; y++) tiles.push({ x: r.cx, y });
      const ok = tiles.filter((p) => map.get(p.x, p.y) === FLOOR);
      const rot = horizontal ? Math.PI / 2 : 0;
      for (const p of ok) out.push({ kind: 'rail', x: p.x + 0.5, y: p.y + 0.5, rot, s: 1, v: 0 });
      if (ok.length > 4) {
        const p = ok[rng.int(1, ok.length - 2)];
        out.push({ kind: 'cart', x: p.x + 0.5, y: p.y + 0.5, rot, s: 1, v: rng.int(0, 1) });
      }
    } else if (t === 'collapsed') {
      const c = rng.shuffle(freeTiles(map, r, roomMask, (x, y) => clear3x3(map, x, y)));
      for (const p of c.slice(0, rng.int(1, 2))) out.push({ kind: 'beamFallen', x: p.x + 0.5, y: p.y + 0.5, rot: rng.range(0, Math.PI * 2), s: 1, v: 0 });
    } else if (t === 'grotto') {
      const c = rng.shuffle(freeTiles(map, r, roomMask, (x, y) => orthWalls(map, x, y) === 2 && wall8(map, x, y) >= 4));
      for (const p of c.slice(0, rng.int(1, 3))) {
        const d = wallDir(map, p.x, p.y)!;
        out.push({ kind: 'crystalBig', x: p.x + 0.5 + d[0] * 0.2, y: p.y + 0.5 + d[1] * 0.2, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.15), v: rng.int(0, 2) });
      }
    }
  }
}

/** Per-tile chances of the small furnishings, by room theme (null = corridor). */
export interface TileOdds {
  crate: number;
  stack: number;
  candles: number;
  candleSpacing: number;
  crystal: number;
  bones: number;
  skulls: number;
  rubble: number;
  boulder: number;
  bedroll: number;
  lamp: number;
  ore: number;
  chalk: number;
}

const BASE: TileOdds = { crate: 0.045, stack: 0, candles: 0.022, candleSpacing: 6, crystal: 0.22, bones: 0.6, skulls: 0, rubble: 0.018, boulder: 0, bedroll: 0, lamp: 0, ore: 0, chalk: 0 };

export const THEME_ODDS: Record<RoomTheme, Partial<TileOdds>> = {
  plain: {},
  storage: { crate: 0.3, stack: 0.6 },
  camp: { crate: 0.05, bedroll: 0.07, lamp: 0.06, chalk: 0.02 },
  chapel: { candles: 0.2, candleSpacing: 1.6, crate: 0, chalk: 0.05 },
  grotto: { crystal: 0.62, crate: 0, candles: 0 },
  carts: { crate: 0.08, ore: 0.08, lamp: 0.03 },
  ossuary: { bones: 0.9, skulls: 0.6, crate: 0, candles: 0.05, candleSpacing: 3 },
  pillars: { rubble: 0.035, crate: 0.02 },
  collapsed: { rubble: 0.16, boulder: 0.09, crate: 0.02, candles: 0 },
  // the cathedral furnishes its rooms itself (world/cathedral.ts); these only count if mine rules ever see them
  nave: { crate: 0 },
  pews: { crate: 0 },
  tombs: { crate: 0, bones: 0.3, skulls: 0.2 },
  glass: { crate: 0 },
  wax: { crate: 0, candles: 0.3, candleSpacing: 1.6 },
  // the core furnishes its chambers itself (world/core.ts)
  obsidian: { crate: 0 },
  embers: { crate: 0 },
  ashfall: { crate: 0 },
  fallen: { crate: 0 },
};

export function oddsFor(theme: RoomTheme | null): TileOdds {
  return theme ? { ...BASE, ...THEME_ODDS[theme] } : { ...BASE, crate: 0, candles: 0, rubble: 0.03 };
}
