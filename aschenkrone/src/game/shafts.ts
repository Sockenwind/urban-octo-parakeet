import { SHAFT, isShaft, shaftDef, shaftDepth, shaftFloor, shaftMods } from '../data/shafts';
import { floorDef, type FloorDef } from '../data/floors';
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
