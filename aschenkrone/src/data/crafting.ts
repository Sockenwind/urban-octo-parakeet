import type { Item, Rarity } from '../items/types';

// Brann's forge: salvaging and reforging. The rules keep crafting below the best drops (see ENTSCHEIDUNGEN):
// a reforged affix rolls in the tier of the item level, only one affix per item can be reforged, and every try costs more.

export type Material = 'asche' | 'kerne';
export const MATERIALS: readonly Material[] = ['asche', 'kerne'];
export type Materials = Record<Material, number>;

export const noMaterials = (): Materials => ({ asche: 0, kerne: 0 });

/** What salvaging an item yields. No shards: selling and salvaging are a choice. */
export const SALVAGE: Record<Rarity, Materials> = {
  common: { asche: 1, kerne: 0 },
  magic: { asche: 2, kerne: 0 },
  rare: { asche: 3, kerne: 1 },
  unique: { asche: 4, kerne: 3 },
};

export const REFORGE = {
  /** new affixes offered per try (plus keeping the old one) */
  offers: 2,
  asche: 2,
  aschePerTry: 1,
  /** rare and glutgeschmiedet items also need Glutkerne: 1, +1 every second try */
  kerne: 1,
  kerneEvery: 2,
  shards: 10,
  shardsPerIlvl: 4,
  /** shards grow by this share per earlier try on the same item */
  shardsPerTry: 0.5,
} as const;

export interface Cost extends Materials {
  shards: number;
}

/** What the next reforge of this item costs (grows with every try on it). */
export function reforgeCost(it: Item): Cost {
  const n = it.reforges ?? 0;
  const precious = it.rarity === 'rare' || it.rarity === 'unique';
  return {
    asche: REFORGE.asche + REFORGE.aschePerTry * n,
    kerne: precious ? REFORGE.kerne + Math.floor(n / REFORGE.kerneEvery) : 0,
    shards: Math.round((REFORGE.shards + REFORGE.shardsPerIlvl * it.ilvl) * (1 + REFORGE.shardsPerTry * n)),
  };
}

export function canPay(have: Materials & { shards: number }, cost: Cost): 'ok' | 'shards' | 'materials' {
  if (have.asche < cost.asche || have.kerne < cost.kerne) return 'materials';
  if (have.shards < cost.shards) return 'shards';
  return 'ok';
}
