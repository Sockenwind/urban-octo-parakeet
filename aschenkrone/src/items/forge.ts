import type { Rng } from '../core/rng';
import { AFFIXES, AFFIX_BY_ID, affixRange, tierForLevel } from '../data/affixes';
import { BASE_BY_ID } from '../data/bases';
import { SALVAGE, type Materials } from '../data/crafting';
import { magicName } from './itemGen';
import type { AffixDef, Item, ItemAffix } from './types';

// Item rules of Brann's forge (no events, no game state): what salvaging gives, what a reforge may offer.

export function salvageYield(it: Item): Materials {
  return { ...SALVAGE[it.rarity] };
}

/** The affix that can be reforged: free until the first try, fixed afterwards. */
export function reforgeable(it: Item, index: number): boolean {
  return index >= 0 && index < it.affixes.length && (it.forged === undefined || it.forged === index);
}

/** At most one prefix and one suffix on magic items, three of each otherwise. */
const maxPerKind = (it: Item): number => (it.rarity === 'magic' ? 1 : 3);

/** Affixes that may take the place of affix `index`: right slot, not on the item yet, prefix/suffix limits kept. */
export function offerPool(it: Item, index: number): AffixDef[] {
  const others = it.affixes.filter((_, i) => i !== index).map((a) => AFFIX_BY_ID[a.id]);
  const count = (k: AffixDef['kind']) => others.filter((d) => d?.kind === k).length;
  return AFFIXES.filter((a) => a.slots.includes(it.slot) && !others.some((d) => d?.id === a.id) && count(a.kind) < maxPerKind(it));
}

/** New affixes for affix `index`, rolled in the tier of the item level – never better than a perfect drop. */
export function rollOffers(rng: Rng, it: Item, index: number, n: number): ItemAffix[] {
  const tier = tierForLevel(it.ilvl);
  return rng
    .shuffle(offerPool(it, index))
    .slice(0, n)
    .map((a) => {
      const [lo, hi] = affixRange(a, tier, it.rarity);
      return { id: a.id, value: rng.int(lo, hi), tier };
    });
}

/** Put a new affix in place of affix `index`; magic items take the name of their affixes. */
export function applyAffix(it: Item, index: number, a: ItemAffix): void {
  it.affixes[index] = { ...a };
  if (it.rarity === 'magic') it.name = magicName(BASE_BY_ID[it.base], it.affixes);
}
