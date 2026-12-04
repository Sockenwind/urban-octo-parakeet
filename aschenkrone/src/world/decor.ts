import type { Rng } from '../core/rng';
import type { Vec2 } from '../core/math';
import type { RoomTheme, ZoneId } from '../data/floors';
import { FLOOR, WALL, type TileMap } from './tilemap';
import type { Decor, DecorKind } from './dungeonGen';
import { orthWalls, wall8, type CorridorLeg } from './carve';
import { awayFrom, oddsFor } from './rooms';

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Small furnishings by rule (KONZEPT 9.2): beams on straight walls, rails in long corridors,
 * crystals in corners, crates in rooms, bones in dead ends – with odds per room theme.
 * `existing` holds the theme centrepieces, so nothing piles up on them.
 */
export function placeDecor(
  rng: Rng,
  map: TileMap,
  roomMask: Int16Array,
  corridorMask: Uint8Array,
  legs: CorridorLeg[],
  startTile: Vec2,
  themes: RoomTheme[],
  zone: ZoneId,
  existing: Decor[] = [],
): Decor[] {
  const out: Decor[] = [];
  const N = map.w;
  const byKind = new Map<DecorKind, Decor[]>();
  const file = (d: Decor) => {
    const l = byKind.get(d.kind);
    if (l) l.push(d);
    else byKind.set(d.kind, [d]);
  };
  for (const d of existing) file(d);
  const add = (d: Decor) => {
    out.push(d);
    file(d);
  };
  const near = (kind: DecorKind, x: number, y: number, r: number) => (byKind.get(kind) ?? []).some((d) => Math.hypot(d.x - x, d.y - y) < r);
  const nearAny = (x: number, y: number, r: number) => existing.some((d) => d.kind !== 'rail' && Math.hypot(d.x - x, d.y - y) < r);
  const nearStart = (x: number, y: number) => Math.hypot(x - startTile.x - 0.5, y - startTile.y - 0.5) < 2.2;

  // rails along some corridor legs
  for (const leg of legs) {
    if (leg.tiles.length < 5 || !rng.chance(zone === 'stollen' ? 0.55 : 0.3)) continue;
    for (const t of leg.tiles) {
      const i = map.idx(t.x, t.y);
      if (!corridorMask[i] || roomMask[i] >= 0 || map.t[i] !== FLOOR) continue;
      add({ kind: 'rail', x: t.x + 0.5, y: t.y + 0.5, rot: leg.horizontal ? Math.PI / 2 : 0, s: 1, v: 0 });
    }
  }
  const beamOdds = zone === 'stollen' ? 0.24 : zone === 'kavernen' ? 0.12 : 0.08;

  for (let y = 1; y < N - 1; y++)
    for (let x = 1; x < N - 1; x++) {
      if (map.get(x, y) !== FLOOR) continue;
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (nearStart(cx, cy) || nearAny(cx, cy, 1.1)) continue;
      const rid = roomMask[map.idx(x, y)];
      const theme = rid >= 0 ? themes[rid] : rid === -2 ? 'plain' : null;
      const o = oddsFor(theme);
      const inRoom = rid >= 0;
      const ow = orthWalls(map, x, y);
      const w8 = wall8(map, x, y);
      const wd = DIRS.find(([dx, dy]) => map.get(x + dx, y + dy) === WALL);

      // things on straight wall runs: support beams, lamps, chalk marks, glowing veins
      for (const [dx, dy] of DIRS) {
        if (map.get(x + dx, y + dy) !== WALL) continue;
        const px = -dy;
        const py = dx;
        const straight =
          map.get(x + px, y + py) === FLOOR &&
          map.get(x - px, y - py) === FLOOR &&
          map.get(x + px + dx, y + py + dy) === WALL &&
          map.get(x - px + dx, y - py + dy) === WALL;
        if (!straight) continue;
        const rot = awayFrom(dx, dy);
        if (rng.chance(beamOdds) && !near('beam', cx, cy, 4.2)) {
          add({ kind: 'beam', x: cx + dx * 0.42, y: cy + dy * 0.42, rot, s: 1, v: rng.int(0, 2) });
        } else if (o.lamp && rng.chance(o.lamp) && !near('lamp', cx, cy, 5)) {
          add({ kind: 'lamp', x: cx + dx * 0.44, y: cy + dy * 0.44, rot, s: 1, v: 0 });
        } else if (rng.chance(o.chalk || (theme === null && zone !== 'sohle' ? 0.012 : 0)) && !near('chalk', cx, cy, 7)) {
          add({ kind: 'chalk', x: cx + dx * 0.49, y: cy + dy * 0.49, rot, s: 1, v: theme === 'chapel' ? 2 : rng.int(0, 3) });
        } else if (zone === 'sohle' && rng.chance(0.1) && !near('vein', cx, cy, 2.6)) {
          add({ kind: 'vein', x: cx + dx * 0.49, y: cy + dy * 0.49, rot, s: rng.range(1.1, 1.6), v: rng.int(0, 2) });
        }
      }

      if (w8 >= 3 && ow >= 1 && rng.chance(o.crystal * (zone === 'kavernen' ? 1.4 : 1)) && !near('crystal', cx, cy, theme === 'grotto' ? 1.2 : 2.5)) {
        let ax = 0;
        let ay = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if ((dx || dy) && map.get(x + dx, y + dy) === WALL) {
              ax += dx;
              ay += dy;
            }
        const l = Math.hypot(ax, ay) || 1;
        add({ kind: 'crystal', x: cx + (ax / l) * 0.28, y: cy + (ay / l) * 0.28, rot: rng.range(0, Math.PI * 2), s: rng.range(0.7, 1.25), v: rng.int(0, 3) });
        continue;
      }
      if (ow === 3 && rng.chance(o.bones)) {
        add({ kind: 'bones', x: cx, y: cy, rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
        continue;
      }
      if (!inRoom || !wd) {
        if (inRoom && theme === 'ossuary' && rng.chance(0.035)) add({ kind: 'bones', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
        else if (rng.chance(o.rubble)) add({ kind: 'rubble', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.6, 1.2), v: rng.int(0, 3) });
        continue;
      }
      const [dx, dy] = wd;
      const corner = ow === 2 && w8 >= 4;
      if (corner && rng.chance(o.stack) && !near('stack', cx, cy, 3)) {
        add({ kind: 'stack', x: cx + dx * 0.12, y: cy + dy * 0.12, rot: rng.range(-0.3, 0.3) + awayFrom(dx, dy), s: 1, v: rng.int(0, 2) });
      } else if (corner && rng.chance(o.skulls) && !near('skulls', cx, cy, 2.5)) {
        add({ kind: 'skulls', x: cx + dx * 0.15, y: cy + dy * 0.15, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.1), v: rng.int(0, 2) });
      } else if (rng.chance(o.bones * 0.3 * (o.skulls ? 1 : 0))) {
        add({ kind: 'bones', x: cx + dx * 0.2, y: cy + dy * 0.2, rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.1), v: rng.int(0, 2) });
      } else if (rng.chance(o.crate)) {
        const kind: DecorKind = rng.chance(0.5) ? 'barrel' : 'crate';
        add({ kind, x: cx + dx * 0.22, y: cy + dy * 0.22, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.1), v: rng.int(0, 2) });
      } else if (rng.chance(o.candles) && !near('candles', cx, cy, o.candleSpacing)) {
        add({ kind: 'candles', x: cx + dx * 0.3, y: cy + dy * 0.3, rot: rng.range(0, Math.PI * 2), s: 1, v: rng.int(2, 4) });
      } else if (rng.chance(o.bedroll) && !near('bedroll', cx, cy, 2)) {
        add({ kind: 'bedroll', x: cx + dx * 0.2, y: cy + dy * 0.2, rot: awayFrom(dx, dy) + Math.PI / 2, s: 1, v: rng.int(0, 2) });
      } else if (rng.chance(o.ore) && !near('ore', cx, cy, 3)) {
        add({ kind: 'ore', x: cx + dx * 0.2, y: cy + dy * 0.2, rot: rng.range(0, Math.PI * 2), s: rng.range(0.85, 1.15), v: rng.int(0, 2) });
      } else if (rng.chance(o.boulder) && !near('boulder', cx, cy, 2.5)) {
        add({ kind: 'boulder', x: cx + dx * 0.3, y: cy + dy * 0.3, rot: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.2), v: rng.int(0, 2) });
      } else if (rng.chance(o.rubble)) {
        add({ kind: 'rubble', x: cx + rng.range(-0.3, 0.3), y: cy + rng.range(-0.3, 0.3), rot: rng.range(0, Math.PI * 2), s: rng.range(0.6, 1.2), v: rng.int(0, 3) });
      }
    }
  return out;
}
