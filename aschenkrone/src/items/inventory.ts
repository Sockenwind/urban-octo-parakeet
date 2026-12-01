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

/** Equip the item at inventory index `i`; the previously equipped item takes its place. */
export function equipFromInventory(h: Hero, i: number): boolean {
  const item = h.inventory[i];
  if (!item) return false;
  const prev = h.equipment[item.slot];
  h.equipment[item.slot] = item;
  h.inventory[i] = prev;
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
