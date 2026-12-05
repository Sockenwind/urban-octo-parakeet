import type { Cost } from './crafting';

// Oswin's fittings: one per lantern, each a trade-off – the lantern is the game's tension and must not just get better.

/** what a fitting changes: light radius (m), maximum glut, decay / spark / brazier glut / shadow brood interval / skill cost (%), glut per hit */
export type FitStat = 'light' | 'glutMax' | 'decayPct' | 'sparkPct' | 'brazierPct' | 'shadowPct' | 'costPct' | 'hitGlut';

export type FittingId = 'weiteLinse' | 'schwererDocht' | 'funkenfaenger' | 'rauchglas' | 'glutkammer' | 'sparbrenner';

export interface FittingDef {
  id: FittingId;
  /** Oswin offers it once the hero has reached this floor */
  minFloor: number;
  cost: Cost;
  fx: Partial<Record<FitStat, number>>;
}

export const FITTINGS: readonly FittingDef[] = [
  { id: 'weiteLinse', minFloor: 1, cost: { shards: 40, asche: 4, kerne: 0 }, fx: { light: 2, decayPct: 50 } },
  { id: 'schwererDocht', minFloor: 1, cost: { shards: 40, asche: 4, kerne: 0 }, fx: { decayPct: -50, light: -1 } },
  { id: 'funkenfaenger', minFloor: 2, cost: { shards: 60, asche: 5, kerne: 0 }, fx: { sparkPct: 100, glutMax: -15 } },
  { id: 'rauchglas', minFloor: 3, cost: { shards: 70, asche: 6, kerne: 1 }, fx: { shadowPct: 60, light: -1 } },
  { id: 'glutkammer', minFloor: 4, cost: { shards: 80, asche: 6, kerne: 1 }, fx: { glutMax: 25, hitGlut: -1 } },
  { id: 'sparbrenner', minFloor: 5, cost: { shards: 90, asche: 8, kerne: 2 }, fx: { costPct: 15, brazierPct: -50 } },
];

/** +1: a positive value helps the hero, -1: a positive value hurts (faster decay) */
export const FIT_GOOD: Record<FitStat, 1 | -1> = { light: 1, glutMax: 1, decayPct: -1, sparkPct: 1, brazierPct: 1, shadowPct: 1, costPct: 1, hitGlut: 1 };

export const FITTING_BY_ID = Object.fromEntries(FITTINGS.map((f) => [f.id, f])) as Record<FittingId, FittingDef>;

export const fittingFx = (id: FittingId | undefined, k: FitStat): number => (id ? (FITTING_BY_ID[id]?.fx[k] ?? 0) : 0);
