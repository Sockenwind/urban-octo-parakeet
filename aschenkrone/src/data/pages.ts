// Journal pages of the lost miner Jost (and two pages from the pit warden's shift book).
// Two pages per floor of act 1; at most one lies on a floor per visit. Texts: `T.pages`.

export const PAGE_COUNT = 12;
export const PAGES_PER_FLOOR = 2;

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
  shardsBase: 20,
  shardsPerFloor: 10,
  /** share of `xpToNext(level)` per page */
  xpShare: 0.12,
} as const;
