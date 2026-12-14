import { mixSeed, Rng } from '../core/rng';
import type { EnemyTypeId } from './enemies';
import { ACTS, FLOORS, ZONES, type Act, type FloorDef, type ZoneId } from './floors';
import type { PackTemplateId } from './packs';

// Glutschächte (V12, KONZEPT 9.3): the endless shafts below the throne, open once the crown was broken. Every
// trip down is a run of its own: its floors mix the three acts, every fifth holds one of their bosses, and each
// floor carries modifiers that stack up with the depth.

/** The first shaft floor, one below the throne (floors 1–16 are the acts). */
export const SHAFT_START = FLOORS.length + 1;
export const isShaft = (floor: number): boolean => floor >= SHAFT_START;
/** Shaft depth 1, 2, … of a floor (0 above the shafts). */
export const shaftDepth = (floor: number): number => Math.max(0, floor - SHAFT_START + 1);
export const shaftFloor = (depth: number): number => SHAFT_START + depth - 1;

export type ShaftModId = 'glutDecay' | 'swift' | 'elitesOnly' | 'tough' | 'fierce' | 'dim' | 'cold' | 'brood';
export const SHAFT_MODS: readonly ShaftModId[] = ['glutDecay', 'swift', 'elitesOnly', 'tough', 'fierce', 'dim', 'cold', 'brood'];

export const SHAFT = {
  /** enemy level of the first shaft floor (that of the core's first floor) and per floor further down */
  levelStart: 20,
  levelStep: 1,
  bossEvery: 5,
  size: [58, 66] as const,
  packEvery: 74,
  elites: 3,
  braziers: [3, 4] as [number, number],
  chests: [2, 3] as [number, number],
  /** one modifier on the first floors, one more every `modEvery` floors, at most `modMax` */
  modEvery: 4,
  modMax: 4,
  /** what each modifier does */
  mod: {
    glutDecay: 2,
    swift: 1.3,
    tough: 1.4,
    fierce: 1.25,
    /** light radius lost (m) */
    dim: 2,
    /** the brood comes this much more often */
    brood: 2,
    /** members of a pack that stay, all of them elites */
    elitesPerPack: 2,
  },
  /** loot: per floor of depth and per modifier more items and shards, and rarer finds (at most ×rareMax) */
  lootPerDepth: 0.05,
  lootPerMod: 0.2,
  rarePerDepth: 0.06,
  rareMax: 3,
  /**
   * Life and damage of some foes in the shafts. The bosses' life is set for their own act (`hpLevel`), their
   * damage for the hero of that act: at the same level the pit warden would last 2.7 times and hit 2.2 times as
   * hard as the Extinguished, so they are evened out to him. The cathedral's glass angels (bouncing shards) and
   * bell carriers (stun) cost the bot two lives per floor there against half a life on the core's floors.
   */
  foeScale: {
    grubenvogt: { hp: 0.38, dmg: 0.45 },
    wachsheilige: { hp: 0.6, dmg: 0.75 },
    erloschener: { hp: 1, dmg: 1 },
    glasengel: { hp: 1, dmg: 0.75 },
    glockentraeger: { hp: 1, dmg: 0.8 },
  } as Partial<Record<EnemyTypeId, { hp: number; dmg: number }>>,
};

/** Packs and arena of each act in the shafts: its last ordinary floor and its boss floor. */
const ACT_FLOORS: Record<Act, { late: number; boss: number }> = { 1: { late: 5, boss: 6 }, 2: { late: 11, boss: 12 }, 3: { late: 15, boss: 16 } };
const ZONE_IDS = Object.keys(ZONES) as ZoneId[];

/** Shaft floor `depth` of run `run`: a zone of any act, its packs plus one from another act; every fifth a boss. */
export function shaftDef(seed: number, run: number, depth: number): FloorDef {
  const rng = new Rng(mixSeed(seed, 'shaft', run, depth));
  const boss = depth % SHAFT.bossEvery === 0;
  const pick = rng.pick(ZONE_IDS);
  const act: Act = boss ? rng.pick(ACTS) : ZONES[pick].act;
  const zone: ZoneId = boss ? FLOORS[ACT_FLOORS[act].boss - 1].zone : pick;
  const src = FLOORS[(boss ? ACT_FLOORS[act].boss : ACT_FLOORS[act].late) - 1];
  const other = FLOORS[ACT_FLOORS[rng.pick(ACTS.filter((a) => a !== act))].late - 1];
  const guest: PackTemplateId = rng.pick(other.packs).id;
  return {
    index: shaftFloor(depth),
    zone,
    size: boss ? src.size : rng.int(SHAFT.size[0], SHAFT.size[1]),
    packEvery: SHAFT.packEvery,
    packs: [...src.packs, { id: guest, weight: 1 }],
    elites: SHAFT.elites,
    braziers: [...SHAFT.braziers],
    chests: [...SHAFT.chests],
    boss,
    waypoint: false,
  };
}

/** How many modifiers a floor at this depth carries. */
export function shaftModCount(depth: number): number {
  return Math.min(SHAFT.modMax, 1 + Math.floor(depth / SHAFT.modEvery));
}

/** The modifiers of shaft floor `depth` of run `run`, none twice. */
export function shaftMods(seed: number, run: number, depth: number): ShaftModId[] {
  const rng = new Rng(mixSeed(seed, 'shaftMods', run, depth));
  return rng.shuffle([...SHAFT_MODS]).slice(0, shaftModCount(depth));
}
