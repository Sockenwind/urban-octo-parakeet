import type { PackTemplateId } from './enemies';

/** The three acts: the salt mine, the sunken sun cathedral, the core. */
export type Act = 1 | 2 | 3;
export const ACTS: readonly Act[] = [1, 2, 3];

/**
 * Sections of an act, each with its own look and room themes: three each in the mine and the cathedral,
 * two in the core (Act 3 has four floors, KONZEPT 9.1).
 */
export type ZoneId = 'stollen' | 'kavernen' | 'sohle' | 'vorhalle' | 'schiff' | 'chor' | 'schlote' | 'herz';

/** What a room is furnished as (see world/rooms.ts, world/cathedral.ts). */
export type RoomTheme =
  | 'plain'
  | 'storage'
  | 'camp'
  | 'chapel'
  | 'grotto'
  | 'carts'
  | 'ossuary'
  | 'pillars'
  | 'collapsed'
  // the sunken cathedral (V8)
  | 'nave'
  | 'pews'
  | 'tombs'
  | 'glass'
  | 'wax'
  // the core (V11)
  | 'obsidian'
  | 'embers'
  | 'ashfall'
  | 'fallen';

/**
 * Mine: rooms, corridors and caves of rock. Cathedral: symmetric halls of masonry, no caves.
 * Core: nothing built any more – chambers grown by a cellular automaton, joined by winding tunnels (KONZEPT 9.1).
 */
export type ZoneStyle = 'mine' | 'cathedral' | 'core';

export interface ZoneDef {
  id: ZoneId;
  act: Act;
  style: ZoneStyle;
  /** Chance that a large BSP leaf becomes a cave. */
  caves: number;
  /** Weights of the room themes (start room and arena stay plain). */
  themes: Partial<Record<RoomTheme, number>>;
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  stollen: { id: 'stollen', act: 1, style: 'mine', caves: 0.18, themes: { plain: 5, storage: 3, camp: 2, carts: 3, chapel: 1, collapsed: 1 } },
  kavernen: { id: 'kavernen', act: 1, style: 'mine', caves: 0.36, themes: { plain: 4, grotto: 4, chapel: 3, storage: 1, carts: 1, pillars: 2, ossuary: 1 } },
  sohle: { id: 'sohle', act: 1, style: 'mine', caves: 0.3, themes: { plain: 4, ossuary: 3, pillars: 3, collapsed: 3, grotto: 1, chapel: 1, camp: 1 } },
  // Act 2: the porches with their benches and shattered windows, the flooded nave, the choir where the wax rose
  vorhalle: { id: 'vorhalle', act: 2, style: 'cathedral', caves: 0, themes: { plain: 3, nave: 3, pews: 3, chapel: 2, glass: 2, tombs: 1 } },
  schiff: { id: 'schiff', act: 2, style: 'cathedral', caves: 0, themes: { plain: 3, nave: 4, pews: 3, glass: 3, wax: 2, tombs: 1 } },
  chor: { id: 'chor', act: 2, style: 'cathedral', caves: 0, themes: { plain: 3, nave: 2, wax: 4, tombs: 3, chapel: 2, glass: 1 } },
  // Act 3: the chimneys of black glass where the sun's heart burnt its way down, then the heart itself
  schlote: { id: 'schlote', act: 3, style: 'core', caves: 1, themes: { plain: 3, obsidian: 4, ashfall: 3, embers: 2, fallen: 2 } },
  herz: { id: 'herz', act: 3, style: 'core', caves: 1, themes: { plain: 2, obsidian: 2, ashfall: 2, embers: 4, fallen: 3 } },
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
  // ---- Act 2: Die versunkene Sonnenkathedrale (6 floors, KONZEPT 9.1)
  {
    index: 7,
    zone: 'vorhalle',
    size: 60,
    packEvery: 72,
    packs: [
      { id: 'geweihte', weight: 3 },
      { id: 'kerzen', weight: 2 },
      { id: 'glocken', weight: 1 },
    ],
    elites: 2,
    braziers: [3, 5],
    chests: [1, 2],
    boss: false,
    waypoint: true,
  },
  {
    index: 8,
    zone: 'vorhalle',
    size: 64,
    packEvery: 74,
    packs: [
      { id: 'geweihte', weight: 3 },
      { id: 'kerzen', weight: 1 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 1 },
    ],
    elites: 2,
    braziers: [4, 5],
    chests: [1, 2],
    boss: false,
    waypoint: false,
  },
  {
    index: 9,
    zone: 'schiff',
    size: 68,
    packEvery: 74,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 1 },
    ],
    elites: 2,
    braziers: [4, 5],
    chests: [1, 2],
    boss: false,
    waypoint: true,
  },
  {
    index: 10,
    zone: 'schiff',
    size: 72,
    packEvery: 76,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 2 },
    ],
    elites: 3,
    braziers: [4, 6],
    chests: [1, 3],
    boss: false,
    waypoint: false,
  },
  {
    index: 11,
    zone: 'chor',
    size: 74,
    packEvery: 78,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 3 },
    ],
    elites: 3,
    braziers: [4, 6],
    chests: [2, 3],
    boss: false,
    waypoint: true,
  },
  {
    index: 12,
    zone: 'chor',
    size: 76,
    packEvery: 80,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 3 },
    ],
    elites: 3,
    braziers: [4, 5],
    chests: [1, 2],
    boss: true,
    waypoint: false,
  },
  // ---- Act 3: Der Kern (4 floors, KONZEPT 9.1)
  {
    index: 13,
    zone: 'schlote',
    size: 64,
    packEvery: 74,
    packs: [
      { id: 'geweihte', weight: 3 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 1 },
    ],
    elites: 3,
    braziers: [3, 4],
    chests: [1, 2],
    boss: false,
    waypoint: true,
  },
  {
    index: 14,
    zone: 'schlote',
    size: 70,
    packEvery: 76,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 1 },
    ],
    elites: 3,
    braziers: [3, 5],
    chests: [1, 2],
    boss: false,
    waypoint: false,
  },
  {
    index: 15,
    zone: 'herz',
    size: 74,
    packEvery: 78,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 3 },
    ],
    elites: 3,
    braziers: [3, 5],
    chests: [2, 3],
    boss: false,
    waypoint: true,
  },
  {
    index: 16,
    zone: 'herz',
    size: 76,
    packEvery: 80,
    packs: [
      { id: 'geweihte', weight: 2 },
      { id: 'engel', weight: 2 },
      { id: 'glocken', weight: 2 },
      { id: 'chor', weight: 3 },
    ],
    elites: 3,
    braziers: [3, 4],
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

/** The act a floor belongs to (the settlement, floor 0, counts as act 1). */
export function actOf(floor: number): Act {
  return floor <= 0 ? 1 : ZONES[floorDef(floor).zone].act;
}

/** First floor of an act. */
export function actStart(act: Act): number {
  return FLOORS.find((f) => ZONES[f.zone].act === act)!.index;
}

/** The act after this one (null after the last). */
export function nextAct(act: Act): Act | null {
  return act < 3 ? ((act + 1) as Act) : null;
}
