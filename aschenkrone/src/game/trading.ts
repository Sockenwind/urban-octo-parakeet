import { buyItem, buyPotion, sellItem, type TradeResult, type VendorId } from '../items/shop';
import type { Game } from './game';

// Trading in the settlement: the item rules live in items/shop.ts, this emits the events.

function report(g: Game, r: TradeResult, kind: 'buy' | 'potion', amount: number): TradeResult {
  if (r === 'ok') g.bus.emit('trade', { kind, amount });
  else if (r === 'shards' || r === 'inventory' || r === 'potionsFull') g.bus.emit('fail', { reason: r });
  return r;
}

/** Buy ware `i` of a trader. */
export function buyWare(g: Game, vendor: VendorId, i: number): TradeResult {
  const it = g.shop[vendor][i];
  const r = buyItem(g.hero, g.shop[vendor], i);
  if (r === 'ok' && it) g.noteItem(it);
  return report(g, r, 'buy', 1);
}

export function buyPotionFrom(g: Game): TradeResult {
  return report(g, buyPotion(g.hero), 'potion', 1);
}

/** Sell an inventory item; returns the shards gained (0 if nothing was sold). */
export function sellFromInventory(g: Game, invIndex: number): number {
  const n = sellItem(g.hero, invIndex);
  if (n > 0) g.bus.emit('trade', { kind: 'sell', amount: n });
  return n;
}
