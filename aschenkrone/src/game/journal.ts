import { xpToNext } from '../data/balance';
import { PAGE_REWARD, pageFloor, pagesOfFloor } from '../data/pages';
import type { WorldObject } from './entities';
import type { Game, Progress } from './game';
import { addXp } from './progression';

// Journal pages: found in the mine, read, handed to the Chronicler for shards and experience.

/** The page that lies on `floor` during this visit: the first one of the floor not found yet. */
export function nextPage(p: Progress, floor: number): number | null {
  return pagesOfFloor(floor).find((id) => !p.pages.includes(id)) ?? null;
}

/** Pages found but not handed in yet, in story order. */
export function undelivered(p: Progress): number[] {
  return p.pages.filter((id) => !p.delivered.includes(id)).sort((a, b) => a - b);
}

export function takePage(g: Game, o: WorldObject): void {
  if (o.page === undefined || o.active) return;
  o.active = true;
  if (!g.progress.pages.includes(o.page)) g.progress.pages.push(o.page);
  g.bus.emit('pageFound', { page: o.page, x: o.x, y: o.y });
}

export function pageReward(id: number, heroLevel: number): { shards: number; xp: number } {
  return {
    shards: PAGE_REWARD.shardsBase + PAGE_REWARD.shardsPerFloor * pageFloor(id),
    xp: Math.round(xpToNext(heroLevel) * PAGE_REWARD.xpShare),
  };
}

/** Hand all open pages to the Chronicler. Returns what was given (nothing if there were no pages). */
export function deliverPages(g: Game): { pages: number[]; shards: number; xp: number } {
  const pages = undelivered(g.progress);
  let shards = 0;
  let xp = 0;
  for (const id of pages) {
    const r = pageReward(id, g.hero.level);
    shards += r.shards;
    xp += r.xp;
  }
  if (!pages.length) return { pages, shards, xp };
  g.progress.delivered.push(...pages);
  g.hero.shards += shards;
  addXp(g, xp);
  g.bus.emit('pagesDelivered', { pages, shards, xp });
  return { pages, shards, xp };
}
