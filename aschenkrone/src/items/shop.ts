import type { ClassId } from '../data/classes';
import type { Rng } from '../core/rng';
import { ECONOMY, HERO, potionPrice } from '../data/balance';
import type { Hero } from '../game/entities';
import { generateItem, rollRarity } from './itemGen';
import { addToInventory } from './inventory';
import type { Item, Slot } from './types';

export type VendorId = 'hedda' | 'oswin';
export type TradeResult = 'ok' | 'shards' | 'inventory' | 'potionsFull' | 'none';

/** What a trader pays for an item. */
export function sellPrice(it: Item): number {
  return Math.max(1, Math.round(ECONOMY.sell[it.rarity] * (1 + ECONOMY.sellPerIlvl * (it.ilvl - 1))));
}

/** What a trader asks for an item. */
export function buyPrice(it: Item): number {
  return sellPrice(it) * ECONOMY.buyMult;
}

const HEDDA_SLOTS: Slot[] = ['weapon', 'shield', 'helm', 'chest', 'boots', 'ring'];

/** Fresh wares for one visit to the settlement. */
export function rollStock(rng: Rng, vendor: VendorId, level: number, cls: ClassId = 'ritter'): Item[] {
  const ilvl = Math.max(1, level);
  const out: Item[] = [];
  const n = ECONOMY.stock[vendor];
  for (let i = 0; i < n; i++) {
    if (vendor === 'oswin') out.push(generateItem(rng, ilvl, { slot: 'lantern', rarity: rollRarity(rng, ECONOMY.oswinWeights), cls }));
    else out.push(generateItem(rng, ilvl, { slot: HEDDA_SLOTS[i % HEDDA_SLOTS.length], rarity: rollRarity(rng, ECONOMY.heddaWeights), cls }));
  }
  return out;
}

export function buyItem(h: Hero, stock: (Item | null)[], i: number): TradeResult {
  const it = stock[i];
  if (!it) return 'none';
  const price = buyPrice(it);
  if (h.shards < price) return 'shards';
  if (!addToInventory(h, it)) return 'inventory';
  h.shards -= price;
  stock[i] = null;
  return 'ok';
}

/** Sell the item at inventory index `i`; returns the shards gained (0 if there is nothing to sell). */
export function sellItem(h: Hero, i: number): number {
  const it = h.inventory[i];
  if (!it) return 0;
  const price = sellPrice(it);
  h.inventory[i] = null;
  h.shards += price;
  return price;
}

export function buyPotion(h: Hero): TradeResult {
  if (h.potions >= HERO.potionsMax) return 'potionsFull';
  const price = potionPrice(h.level);
  if (h.shards < price) return 'shards';
  h.shards -= price;
  h.potions++;
  return 'ok';
}
