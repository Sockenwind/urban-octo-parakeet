import type { PackTemplateId } from './enemies';

/** The three sections of Act 1, each with its own look, room themes and cave share. */
export type ZoneId = 'stollen' | 'kavernen' | 'sohle';

/** What a room is furnished as (see world/rooms.ts). */
export type RoomTheme = 'plain' | 'storage' | 'camp' | 'chapel' | 'grotto' | 'carts' | 'ossuary' | 'pillars' | 'collapsed';

export interface ZoneDef {
  id: ZoneId;
  /** Chance that a large BSP leaf becomes a cave. */
  caves: number;
  /** Weights of the room themes (start room and arena stay plain). */
  themes: Partial<Record<RoomTheme, number>>;
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  stollen: { id: 'stollen', caves: 0.18, themes: { plain: 5, storage: 3, camp: 2, carts: 3, chapel: 1, collapsed: 1 } },
  kavernen: { id: 'kavernen', caves: 0.36, themes: { plain: 4, grotto: 4, chapel: 3, storage: 1, carts: 1, pillars: 2, ossuary: 1 } },
  sohle: { id: 'sohle', caves: 0.3, themes: { plain: 4, ossuary: 3, pillars: 3, collapsed: 3, grotto: 1, chapel: 1, camp: 1 } },
};

export interface FloorDef {
  index: number;
  zone: ZoneId;
  size: number;
  /** One pack per this many walkable tiles. */
  packEvery: number;
  packs: { id: PackTemplateId; weight: number }[];
  elites: number;
  braziers: [number, number];
  chests: [number, number];
  boss: boolean;
  /** The lift in the settlement can go straight to this floor once it was reached. */
  waypoint: boolean;
}

export const FLOORS: FloorDef[] = [
  {
    index: 1,
    zone: 'stollen',
    size: 48,
    packEvery: 68,
    packs: [
      { id: 'aschlinge', weight: 3 },
      { id: 'graeber', weight: 2 },
    ],
    elites: 1,
    braziers: [3, 4],
    chests: [1, 2],
    boss: false,
    waypoint: true,
  },
  {
    index: 2,
    zone: 'stollen',
    size: 56,
    packEvery: 70,
    packs: [
      { id: 'aschlinge', weight: 3 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 1 },
    ],
    elites: 1,
    braziers: [3, 5],
    chests: [1, 2],
    boss: false,
    waypoint: false,
  },
  {
    index: 3,
    zone: 'kavernen',
    size: 62,
    packEvery: 72,
    packs: [
      { id: 'aschlinge', weight: 3 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 2 },
      { id: 'gemischt', weight: 1 },
    ],
    elites: 2,
    braziers: [4, 5],
    chests: [1, 2],
    boss: false,
    waypoint: true,
  },
  {
    index: 4,
    zone: 'kavernen',
    size: 68,
    packEvery: 74,
    packs: [
      { id: 'aschlinge', weight: 2 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 3 },
      { id: 'gemischt', weight: 2 },
    ],
    elites: 2,
    braziers: [4, 5],
    chests: [1, 3],
    boss: false,
    waypoint: false,
  },
  {
    index: 5,
    zone: 'sohle',
    size: 74,
    packEvery: 76,
    packs: [
      { id: 'aschlinge', weight: 2 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 2 },
      { id: 'gemischt', weight: 3 },
    ],
    elites: 3,
    braziers: [4, 6],
    chests: [2, 3],
    boss: false,
    waypoint: true,
  },
  {
    index: 6,
    zone: 'sohle',
    size: 76,
    packEvery: 80,
    packs: [
      { id: 'aschlinge', weight: 2 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 2 },
      { id: 'gemischt', weight: 3 },
    ],
    elites: 3,
    braziers: [4, 5],
    chests: [1, 2],
    boss: true,
    waypoint: false,
  },
];

export function floorDef(index: number): FloorDef {
  return FLOORS[Math.max(0, Math.min(FLOORS.length - 1, index - 1))];
}

/** Floors the lift can reach from the settlement after having been down to `maxFloor`. */
export function waypointsUpTo(maxFloor: number): number[] {
  return FLOORS.filter((f) => f.waypoint && f.index <= maxFloor).map((f) => f.index);
}
