import { actOf, type Act } from './floors';

// Journal pages: two per floor, at most one lies on a floor per visit. Act 1 (ids 0–11): the lost miner Jost
// and the pit warden's shift book. Act 2 (ids 12–23): the sunken cathedral. Act 3 (ids 24–31): the core.
// Texts: `T.pages`.

export const PAGE_COUNT = 32;
export const PAGES_PER_FLOOR = 2;

/** The act a page belongs to (the act of the floor it lies on). */
export const pageAct = (id: number): Act => actOf(pageFloor(id));

/** The page ids of an act, in order. */
export function actPages(act: Act): number[] {
  const out: number[] = [];
  for (let id = 0; id < PAGE_COUNT; id++) if (pageAct(id) === act) out.push(id);
  return out;
}

/** Page ids (0-based) that can be found on `floor`. */
export function pagesOfFloor(floor: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < PAGES_PER_FLOOR; i++) {
    const id = (floor - 1) * PAGES_PER_FLOOR + i;
    if (floor >= 1 && id < PAGE_COUNT) out.push(id);
  }
  return out;
}

export function pageFloor(id: number): number {
  return Math.floor(id / PAGES_PER_FLOOR) + 1;
}

/** Jost's letters to his mother; once one is handed in, Hedda has heard it. */
export const LETTER_PAGES: readonly number[] = [4, 7];

/** What the Chronicler gives for a page: shards by depth, XP as a share of the hero's next level. */
export const PAGE_REWARD = {
  shardsBase: 10,
  shardsPerFloor: 5,
  /** share of `xpToNext(level)` per page */
  xpShare: 0.12,
} as const;
