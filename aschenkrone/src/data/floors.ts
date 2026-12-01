import type { PackTemplateId } from './enemies';

export interface FloorDef {
  index: number;
  size: number;
  /** One pack per this many walkable tiles. */
  packEvery: number;
  packs: { id: PackTemplateId; weight: number }[];
  elites: number;
  braziers: [number, number];
  chests: [number, number];
  boss: boolean;
}

export const FLOORS: FloorDef[] = [
  {
    index: 1,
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
  },
  {
    index: 2,
    size: 56,
    packEvery: 72,
    packs: [
      { id: 'aschlinge', weight: 3 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 2 },
      { id: 'gemischt', weight: 1 },
    ],
    elites: 2,
    braziers: [3, 5],
    chests: [1, 2],
    boss: false,
  },
  {
    index: 3,
    size: 64,
    packEvery: 78,
    packs: [
      { id: 'aschlinge', weight: 2 },
      { id: 'graeber', weight: 2 },
      { id: 'moenche', weight: 2 },
      { id: 'gemischt', weight: 2 },
    ],
    elites: 2,
    braziers: [3, 5],
    chests: [1, 2],
    boss: true,
  },
];

export function floorDef(index: number): FloorDef {
  return FLOORS[Math.max(0, Math.min(FLOORS.length - 1, index - 1))];
}
