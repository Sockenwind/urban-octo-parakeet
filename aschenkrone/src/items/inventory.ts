import { BASE_BY_ID } from '../data/bases';
import type { Hero } from '../game/entities';
import type { Item, Slot } from './types';

export function freeSlot(h: Hero): number {
  return h.inventory.indexOf(null);
}

export function addToInventory(h: Hero, item: Item): boolean {
  const i = freeSlot(h);
  if (i < 0) return false;
  h.inventory[i] = item;
  return true;
}

/** A weapon that needs both hands: no shield beside it. */
export function isTwoHanded(it: Item | null | undefined): boolean {
  return !!it && !!BASE_BY_ID[it.base]?.weapon?.twoHanded;
}

/**
 * Why `item` can't be equipped right now: weapons and off hands of the other class ('class');
 * a shield or prism doesn't fit beside a two-handed weapon ('hands');
 * a two-handed weapon puts the shield into the bag, which needs room for it ('full').
 */
export function equipProblem(h: Hero, item: Item): 'hands' | 'full' | 'class' | null {
  const base = BASE_BY_ID[item.base];
  if (base?.cls && base.cls !== h.cls) return 'class';
  if (item.slot === 'shield' && isTwoHanded(h.equipment.weapon)) return 'hands';
  if (isTwoHanded(item) && h.equipment.shield) {
    // the weapon's bag cell takes the old weapon, so the shield needs another free cell (or that one, if no weapon was worn)
    const free = h.inventory.filter((x) => x === null).length + (h.equipment.weapon ? 0 : 1);
    if (free < 1) return 'full';
  }
  return null;
}

/** Equip the item at inventory index `i`; the previously equipped item takes its place. */
export function equipFromInventory(h: Hero, i: number): boolean {
  const item = h.inventory[i];
  if (!item || equipProblem(h, item)) return false;
  const prev = h.equipment[item.slot];
  h.equipment[item.slot] = item;
  h.inventory[i] = prev;
  if (isTwoHanded(item) && h.equipment.shield) {
    h.inventory[freeSlot(h)] = h.equipment.shield;
    h.equipment.shield = null;
  }
  return true;
}

export function unequip(h: Hero, slot: Slot, toIndex?: number): boolean {
  const item = h.equipment[slot];
  if (!item) return false;
  const i = toIndex !== undefined && h.inventory[toIndex] === null ? toIndex : freeSlot(h);
  if (i < 0) return false;
  h.inventory[i] = item;
  h.equipment[slot] = null;
  return true;
}

export function moveInInventory(h: Hero, from: number, to: number): void {
  if (from === to) return;
  const a = h.inventory[from];
  h.inventory[from] = h.inventory[to];
  h.inventory[to] = a;
}
