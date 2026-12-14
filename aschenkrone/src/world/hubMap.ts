import type { Vec2 } from '../core/math';
import { HUB, hubPlan, type HubPlan } from '../data/hub';
import type { FloorLayout } from './dungeonGen';
import { BLOCK, FLOOR, TileMap, WALL, bfsDistances } from './tilemap';

/** Village-local metres → world (tile) coordinates of the hub map. */
export const hubToWorld = (x: number, z: number): Vec2 => ({ x: x + HUB.offsetX, y: z + HUB.offsetZ });

function inFootprint(px: number, pz: number, x: number, z: number, rot: number, hw: number, hd: number): boolean {
  const dx = px - x;
  const dz = pz - z;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd;
}

/** Tile map of the settlement: the plaza and the yard before the mine are walkable, buildings and props block. */
export function buildHubMap(plan: HubPlan): TileMap {
  const N = HUB.size;
  const map = new TileMap(N, N);
  const P = HUB.plaza;
  for (let ty = 0; ty < N; ty++)
    for (let tx = 0; tx < N; tx++) {
      const x = tx + 0.5 - HUB.offsetX;
      const z = ty + 0.5 - HUB.offsetZ;
      const open = Math.hypot(x - P.x, z - P.z) < P.r && z > HUB.cliffZ && (z > HUB.sideZ || Math.abs(x) < HUB.sideX);
      if (!open) continue;
      let blocked = Math.hypot(x - plan.fire.x, z - plan.fire.z) < HUB.fireBlock;
      blocked ||= Math.hypot(x - plan.lift.x, z - plan.lift.z) < HUB.liftBlock;
      const m = HUB.houseMargin;
      for (const h of plan.houses) blocked ||= inFootprint(x, z, h.x, h.z, h.rot, h.w / 2 + m, h.d / 2 + m);
      for (const f of plan.folk) blocked ||= Math.hypot(x - f.x, z - f.z) < HUB.folkBlock;
      for (const n of plan.npcs) blocked ||= Math.hypot(x - n.x, z - n.z) < 0.5;
      for (const p of plan.props) blocked ||= Math.hypot(x - p.x, z - p.z) < p.r;
      map.set(tx, ty, blocked ? BLOCK : FLOOR);
    }
  // drop pockets that cannot be reached from the hero's start
  const s = hubToWorld(HUB.heroStart.x, HUB.heroStart.z);
  const d = bfsDistances(map, Math.floor(s.x), Math.floor(s.y));
  for (let i = 0; i < map.t.length; i++) if (map.t[i] === FLOOR && d[i] < 0) map.t[i] = WALL;
  return map;
}

/** The hub as a level layout (no rooms, packs or braziers; the lift is the exit). */
export function generateHub(): FloorLayout {
  const plan = hubPlan();
  const map = buildHubMap(plan);
  const start = hubToWorld(HUB.heroStart.x, HUB.heroStart.z);
  return {
    seed: 0,
    index: 0,
    zone: 'stollen',
    map,
    rooms: [],
    start,
    startRoom: -1,
    exit: hubToWorld(plan.lift.x, plan.lift.z),
    braziers: [],
    packs: [],
    chests: [],
    decor: [],
    themes: [],
    pillars: [],
    page: null,
    arena: null,
    arenaBraziers: [],
    bossSpawn: null,
    dist: bfsDistances(map, Math.floor(start.x), Math.floor(start.y)),
    hub: plan,
  };
}
