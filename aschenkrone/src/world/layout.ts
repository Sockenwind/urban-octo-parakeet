import type { Vec2 } from '../core/math';
import type { EnemyTypeId } from '../data/enemies';
import type { PackTemplateId } from '../data/packs';
import type { RoomTheme, ZoneId } from '../data/floors';
import type { HubPlan } from '../data/hub';
import type { TileMap } from './tilemap';

// The shapes of a generated floor (dungeonGen.ts makes them, everything else reads them).

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Room extends Rect {
  id: number;
  cx: number;
  cy: number;
  cave: boolean;
}

export type DecorKind =
  | 'beam'
  | 'crystal'
  | 'barrel'
  | 'crate'
  | 'rail'
  | 'bones'
  | 'candles'
  | 'rubble'
  // room themes (V3)
  | 'stack'
  | 'altar'
  | 'firepit'
  | 'bedroll'
  | 'lamp'
  | 'cart'
  | 'ore'
  | 'skulls'
  | 'crystalBig'
  | 'boulder'
  | 'beamFallen'
  | 'chalk'
  | 'vein'
  // the cathedral (act 2)
  | 'pew'
  | 'sarcophagus'
  | 'statue'
  | 'window'
  | 'candelabrum'
  | 'waxPool'
  | 'shards'
  // the core (act 3)
  | 'obsidian'
  | 'basalt'
  | 'emberPool'
  | 'slagRock'
  | 'ashHeap'
  | 'ashFigure'
  | 'fallenBearer'
  | 'sunShard';

export interface Decor {
  kind: DecorKind;
  x: number;
  y: number;
  rot: number;
  s: number;
  v: number;
}

export interface PackSpawn {
  x: number;
  y: number;
  template: PackTemplateId;
  members: EnemyTypeId[];
  elite: EnemyTypeId | null;
  dist: number;
}

export interface FloorLayout {
  seed: number;
  index: number;
  /** The zone it was built as (the settlement counts as the first one); the shafts mix them. */
  zone: ZoneId;
  map: TileMap;
  rooms: Room[];
  start: Vec2;
  startRoom: number;
  exit: Vec2 | null;
  braziers: Vec2[];
  packs: PackSpawn[];
  chests: Vec2[];
  decor: Decor[];
  /** Furnishing theme per room (index = room id). */
  themes: RoomTheme[];
  /** Stone pillars of pillar halls (BLOCK tiles, drawn like walls). */
  pillars: Vec2[];
  /** Where a journal page may lie (walkable tile, usually a far dead end). */
  page: Vec2 | null;
  arena: Room | null;
  arenaBraziers: Vec2[];
  bossSpawn: Vec2 | null;
  /** BFS step distance from the start tile (before props were placed). */
  dist: Int32Array;
  /** Set for the settlement "Letzte Flamme" (floor 0). */
  hub?: HubPlan;
}
