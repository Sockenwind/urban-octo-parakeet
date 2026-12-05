import { canPay, reforgeCost, REFORGE, type Cost, type Materials } from '../data/crafting';
import { FITTING_BY_ID, type FittingId } from '../data/fittings';
import { applyAffix, reforgeable, rollOffers, salvageYield } from '../items/forge';
import type { Item, ItemAffix, Rarity } from '../items/types';
import { SLOTS } from '../items/types';
import type { Hero } from './entities';
import type { Game } from './game';

// Crafting in the settlement: Brann salvages and reforges, Oswin sets lantern fittings. Emits the events.

/** A paid reforge waiting for the choice: new affixes for affix `index` of item `uid` (kept until chosen). */
export interface ForgeOffer {
  uid: number;
  index: number;
  offers: ItemAffix[];
}

export type CraftResult = 'ok' | 'none' | 'locked' | 'shards' | 'materials' | 'same';

/** The item with this uid, in the bag or worn. */
export function findItem(h: Hero, uid: number): { item: Item; equipped: boolean } | null {
  const inv = h.inventory.find((it) => it?.uid === uid);
  if (inv) return { item: inv, equipped: false };
  for (const s of SLOTS) if (h.equipment[s]?.uid === uid) return { item: h.equipment[s]!, equipped: true };
  return null;
}

function pay(g: Game, cost: Cost): CraftResult {
  const h = g.hero;
  const r = canPay({ ...h.materials, shards: h.shards }, cost);
  if (r !== 'ok') {
    g.bus.emit('fail', { reason: r });
    return r;
  }
  h.shards -= cost.shards;
  h.materials.asche -= cost.asche;
  h.materials.kerne -= cost.kerne;
  return 'ok';
}

function gain(h: Hero, m: Materials): void {
  h.materials.asche += m.asche;
  h.materials.kerne += m.kerne;
}

/** Salvage the item at inventory index `i` (worn items are never salvaged). */
export function salvage(g: Game, i: number): Materials | null {
  const it = g.hero.inventory[i];
  if (!it) return null;
  const got = salvageYield(it);
  g.hero.inventory[i] = null;
  gain(g.hero, got);
  g.bus.emit('salvage', { n: 1, ...got });
  return got;
}

const BULK: readonly Rarity[] = ['common', 'magic'];

/** How many common and magic items the bag holds (salvaged together). */
export function bulkCount(h: Hero): number {
  return h.inventory.reduce((n, it) => n + (it && BULK.includes(it.rarity) ? 1 : 0), 0);
}

/** Salvage every common and magic item in the bag. */
export function salvageBulk(g: Game): Materials & { n: number } {
  const h = g.hero;
  const out = { n: 0, asche: 0, kerne: 0 };
  h.inventory.forEach((it, i) => {
    if (!it || !BULK.includes(it.rarity)) return;
    const got = salvageYield(it);
    h.inventory[i] = null;
    gain(h, got);
    out.n++;
    out.asche += got.asche;
    out.kerne += got.kerne;
  });
  if (out.n) g.bus.emit('salvage', out);
  return out;
}

/** Pay for a reforge of affix `index` and roll the offers. The first try fixes which affix Brann works on. */
export function startReforge(g: Game, uid: number, index: number): CraftResult {
  const found = findItem(g.hero, uid);
  if (!found) return 'none';
  const it = found.item;
  if (!reforgeable(it, index)) return 'locked';
  const r = pay(g, reforgeCost(it));
  if (r !== 'ok') return r;
  it.forged = index;
  it.reforges = (it.reforges ?? 0) + 1;
  g.forgeOffer = { uid, index, offers: rollOffers(g.rng.forge, it, index, REFORGE.offers) };
  g.bus.emit('reforgeRoll', { uid });
  return 'ok';
}

/** Take offer `choice` (or keep the old affix with -1). */
export function finishReforge(g: Game, choice: number): boolean {
  const o = g.forgeOffer;
  if (!o) return false;
  g.forgeOffer = null;
  const found = findItem(g.hero, o.uid);
  const a = o.offers[choice];
  if (!found || !a) {
    g.bus.emit('reforged', { uid: o.uid, kept: true });
    return false;
  }
  applyAffix(found.item, o.index, a);
  if (found.equipped) g.recomputeStats();
  g.bus.emit('reforged', { uid: o.uid, kept: false });
  return true;
}

/** Oswin offers a fitting once the hero has been that deep. */
export function fittingOffered(g: Game, id: FittingId): boolean {
  return g.progress.maxFloor >= FITTING_BY_ID[id].minFloor;
}

/** Set a fitting in the worn lantern; the old one is lost. */
export function setFitting(g: Game, id: FittingId): CraftResult {
  const lantern = g.hero.equipment.lantern;
  if (!lantern) return 'none';
  if (!fittingOffered(g, id)) return 'locked';
  if (lantern.fitting === id) return 'same';
  const r = pay(g, FITTING_BY_ID[id].cost);
  if (r !== 'ok') return r;
  lantern.fitting = id;
  g.recomputeStats();
  g.bus.emit('fittingSet', { fitting: id });
  return 'ok';
}
