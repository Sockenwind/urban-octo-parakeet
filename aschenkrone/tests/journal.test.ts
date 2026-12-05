import { describe, expect, it } from 'vitest';
import { FLOORS, floorDef } from '../src/data/floors';
import { PAGE_COUNT, pageFloor, pagesOfFloor } from '../src/data/pages';
import { Game } from '../src/game/game';
import { deliverPages, nextPage, takePage, undelivered } from '../src/game/journal';
import { T } from '../src/i18n/de';
import { generateFloor } from '../src/world/dungeonGen';
import { FLOOR } from '../src/world/tilemap';

describe('journal pages', () => {
  it('has twelve texts, two per floor of act 1', () => {
    expect(T.pages.texts.length).toBe(PAGE_COUNT);
    expect(FLOORS.flatMap((f) => pagesOfFloor(f.index))).toEqual([...Array(PAGE_COUNT).keys()]);
    expect(pageFloor(11)).toBe(6);
  });

  it('every floor has a reachable page spot away from start, braziers and the boss arena', () => {
    for (let seed = 1; seed <= 25; seed++)
      for (const def of FLOORS) {
        const L = generateFloor(seed, def);
        const p = L.page;
        expect(p, `seed ${seed} floor ${def.index}`).not.toBeNull();
        const tx = Math.floor(p!.x);
        const ty = Math.floor(p!.y);
        expect(L.map.get(tx, ty)).toBe(FLOOR);
        expect(L.dist[L.map.idx(tx, ty)]).toBeGreaterThan(0);
        expect(Math.hypot(p!.x - L.start.x, p!.y - L.start.y)).toBeGreaterThan(6);
        if (L.arena) {
          const a = L.arena;
          expect(tx >= a.x && tx < a.x + a.w && ty >= a.y && ty < a.y + a.h).toBe(false);
        }
        expect(L.decor.some((d) => d.kind !== 'rail' && d.kind !== 'beam' && Math.hypot(d.x - p!.x, d.y - p!.y) < 0.9)).toBe(false);
      }
  });

  it('lays at most one page per visit, the next one of the floor', () => {
    const g = new Game(3);
    g.startFloor(2);
    const pages = () => g.objects.filter((o) => o.kind === 'page');
    expect(pages().map((o) => o.page)).toEqual([2]);
    takePage(g, pages()[0]);
    expect(g.progress.pages).toEqual([2]);
    expect(pages()[0].active).toBe(true);
    g.startFloor(2, { descent: 1 });
    expect(pages().map((o) => o.page)).toEqual([3]);
    takePage(g, pages()[0]);
    g.startFloor(2, { descent: 2 });
    expect(pages()).toEqual([]);
    expect(nextPage(g.progress, 2)).toBeNull();
    expect(nextPage(g.progress, floorDef(6).index)).toBe(10);
  });

  it('the Chronicler pays shards and experience for every page, once', () => {
    const g = new Game(9);
    g.progress.pages = [5, 0];
    const shards = g.hero.shards;
    const xp = g.hero.xp;
    const r = deliverPages(g);
    expect(r.pages).toEqual([0, 5]);
    expect(r.shards).toBe(15 + 25);
    expect(g.hero.shards).toBe(shards + r.shards);
    expect(g.hero.xp + (g.hero.level > 1 ? 1e9 : 0)).toBeGreaterThan(xp);
    expect(undelivered(g.progress)).toEqual([]);
    expect(deliverPages(g)).toEqual({ pages: [], shards: 0, xp: 0 });
  });
});
