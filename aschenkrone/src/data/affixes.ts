import type { AffixDef } from '../items/types';

/**
 * min/max span the full range of act 1; tiers split it into thirds (T1 = iLvl 1–3, T2 = 4–6, T3 = 7–11).
 * T4 (iLvl 12+, the cathedral) reaches one third beyond max.
 */
export const AFFIXES: AffixDef[] = [
  { id: 'geschaerft', kind: 'prefix', stat: 'dmgPct', min: 8, max: 30, slots: ['weapon'] },
  { id: 'gluehend', kind: 'prefix', stat: 'fireFlat', min: 3, max: 12, slots: ['weapon', 'ring'] },
  { id: 'gehaertet', kind: 'prefix', stat: 'armorFlat', min: 10, max: 40, slots: ['helm', 'chest', 'boots'] },
  { id: 'hungrig', kind: 'prefix', stat: 'leech', min: 1, max: 3, slots: ['weapon', 'ring'] },
  { id: 'flink', kind: 'prefix', stat: 'atkSpeedPct', min: 5, max: 15, slots: ['weapon', 'ring'] },
  { id: 'leuchtend', kind: 'prefix', stat: 'lightRadius', min: 1, max: 3, slots: ['lantern', 'helm'] },
  { id: 'sparsam', kind: 'prefix', stat: 'glutCostPct', min: 5, max: 15, slots: ['lantern', 'ring'] },
  { id: 'schwelend', kind: 'prefix', stat: 'burnDurPct', min: 5, max: 20, slots: ['weapon', 'lantern'] },
  { id: 'baer', kind: 'suffix', stat: 'life', min: 15, max: 60, slots: ['weapon', 'helm', 'chest', 'boots', 'ring', 'lantern'] },
  { id: 'glut', kind: 'suffix', stat: 'glutMax', min: 10, max: 30, slots: ['lantern', 'chest', 'ring'] },
  { id: 'funken', kind: 'suffix', stat: 'glutPerHit', min: 1, max: 2, slots: ['weapon', 'lantern'] },
  { id: 'falke', kind: 'suffix', stat: 'critChance', min: 3, max: 10, slots: ['weapon', 'helm', 'ring'] },
  { id: 'henker', kind: 'suffix', stat: 'critDmg', min: 15, max: 50, slots: ['weapon', 'ring'] },
  { id: 'wanderer', kind: 'suffix', stat: 'moveSpeedPct', min: 5, max: 15, slots: ['boots'] },
  { id: 'wacht', kind: 'suffix', stat: 'lifeRegen', min: 1, max: 4, slots: ['chest', 'helm', 'boots'] },
  { id: 'lichtbringer', kind: 'suffix', stat: 'dmgVsBlinded', min: 10, max: 25, slots: ['weapon', 'lantern'] },
  { id: 'nacht', kind: 'suffix', stat: 'dmgVsDark', min: 10, max: 25, slots: ['weapon', 'ring'] },
];

export const AFFIX_BY_ID: Record<string, AffixDef> = Object.fromEntries(AFFIXES.map((a) => [a.id, a]));

export function tierForLevel(ilvl: number): number {
  return ilvl <= 3 ? 1 : ilvl <= 6 ? 2 : ilvl <= 11 ? 3 : 4;
}

export function tierRange(a: AffixDef, tier: number): [number, number] {
  const span = (a.max - a.min) / 3;
  const lo = a.min + span * (tier - 1);
  const hi = tier === 3 ? a.max : a.min + span * tier;
  if (tier >= 4) return [a.max, Math.max(a.max, Math.round(a.max + span))];
  return [Math.round(lo), Math.max(Math.round(lo), Math.round(hi))];
}
