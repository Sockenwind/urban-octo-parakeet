import { LOOT } from '../data/balance';
import { SHAFT, isShaft, shaftDef, shaftDepth, shaftFloor, shaftMods, type ShaftModId } from '../data/shafts';
import { floorDef, type FloorDef } from '../data/floors';
import type { Rarity } from '../items/types';
import type { Enemy } from './entities';
import type { Game } from './game';

// The Glutschächte in play (V12, KONZEPT 9.3): runs, their depth and time, the boss every fifth floor.

/** A save's state of the shafts. */
export interface ShaftProgress {
  /** trips into the shafts so far; a run's floors, modifiers and bosses come from it */
  run: number;
  /** deepest floor of the current run, and the seconds spent on shaft floors until it was reached */
  depth: number;
  time: number;
  /** seconds spent on shaft floors in the current run so far */
  clock: number;
  /** deepest floor of any run */
  best: number;
  /** bosses slain in the shafts */
  bosses: number;
}

export const NEW_SHAFT: ShaftProgress = { run: 0, depth: 0, time: 0, clock: 0, best: 0, bosses: 0 };

/** What the modifiers and the depth of the current floor do, as factors (worked out once per floor). */
export interface ShaftFx {
  /** glut decay, enemy speed, life and damage, how often the brood comes */
  decay: number;
  speed: number;
  hp: number;
  dmg: number;
  brood: number;
  /** light radius lost (m) */
  dim: number;
  /** braziers fill the flasks */
  potions: boolean;
  elitesOnly: boolean;
  /** more items and shards */
  loot: number;
  weights: Record<Rarity, number>;
}

export const NO_SHAFT_FX: ShaftFx = { decay: 1, speed: 1, hp: 1, dmg: 1, brood: 1, dim: 0, potions: true, elitesOnly: false, loot: 1, weights: LOOT.rarityWeights };

/** The factors of a shaft floor: its modifiers, and loot that grows with depth and modifiers (rare finds too). */
export function shaftFx(mods: readonly ShaftModId[], depth: number): ShaftFx {
  const M = SHAFT.mod;
  const has = (m: ShaftModId) => mods.includes(m);
  const rare = Math.min(SHAFT.rareMax, 1 + SHAFT.rarePerDepth * depth);
  const w = LOOT.rarityWeights;
  return {
    decay: has('glutDecay') ? M.glutDecay : 1,
    speed: has('swift') ? M.swift : 1,
    hp: has('tough') ? M.tough : 1,
    dmg: has('fierce') ? M.fierce : 1,
    brood: has('brood') ? M.brood : 1,
    dim: has('dim') ? M.dim : 0,
    potions: !has('cold'),
    elitesOnly: has('elitesOnly'),
    loot: 1 + SHAFT.lootPerDepth * depth + SHAFT.lootPerMod * mods.length,
    weights: { common: w.common, magic: w.magic, rare: w.rare * rare, unique: w.unique * rare },
  };
}

/** `n` scaled by the floor's loot factor; the fraction is a chance for one more. */
export function moreLoot(g: Game, n: number): number {
  const x = n * g.shaftFx.loot;
  return Math.floor(x) + (g.rng.loot.chance(x - Math.floor(x)) ? 1 : 0);
}

/** The shafts are open once the crown lies broken (KONZEPT 3: wearing it leads to New Game+ instead). */
export function shaftsOpen(g: Game): boolean {
  return g.progress.ending === 'broken';
}

/** The plan of floor `n`: an act's floor, or a floor of the current run in the shafts. */
export function planOf(g: Game, n: number): FloorDef {
  return isShaft(n) ? shaftDef(g.seed, g.progress.shaft.run, shaftDepth(n)) : floorDef(n);
}

/** Set off from the settlement: a new run starts on the first shaft floor (a way back into an old run closes). */
export function startShaftRun(g: Game): void {
  const s = g.progress.shaft;
  s.run++;
  s.depth = 0;
  s.time = 0;
  s.clock = 0;
  if (g.portal && isShaft(g.portal.floor)) g.portal = null;
  g.bus.emit('shaftRun', { run: s.run });
  g.startFloor(shaftFloor(1));
}

/** A shaft floor was entered: its modifiers apply; a new depth counts for the run (and the leaderboard). */
export function enterShaftFloor(g: Game, n: number): void {
  const s = g.progress.shaft;
  const depth = shaftDepth(n);
  g.mods = shaftMods(g.seed, s.run, depth);
  g.shaftFx = shaftFx(g.mods, depth);
  if (depth <= s.depth) return;
  s.depth = depth;
  s.time = s.clock;
  s.best = Math.max(s.best, depth);
  g.bus.emit('shaftDepth', { run: s.run, depth, time: s.time, mods: g.mods.length });
}

/** The bosses keep their own mechanics but are evened out in life and damage (SHAFT.bossScale). */
export function scaleShaftBoss(b: Enemy): void {
  const k = SHAFT.bossScale[b.def.id];
  if (!k) return;
  b.hp = b.maxHp = Math.round(b.maxHp * k.hp);
  b.dmg *= k.dmg;
}

/** The boss of a shaft floor fell (a few seconds ago): no act ends, the lift down rises where he stood. */
export function shaftBossDown(g: Game): void {
  const b = g.enemyById(g.bossId);
  const at = g.layout.bossSpawn ?? { x: g.hero.x, y: g.hero.y };
  const p = g.findSpawnPos(at.x, at.y, 0, 2.5, 0.9) ?? at;
  g.objects.push({ id: g.newId(), kind: 'exit', x: p.x, y: p.y, radius: 0.7, active: false, arena: false, t: 0 });
  g.progress.shaft.bosses++;
  g.bus.emit('shaftBoss', { depth: shaftDepth(g.floor), boss: b?.def.id ?? 'grubenvogt', x: p.x, y: p.y });
}
