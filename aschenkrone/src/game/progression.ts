import { HERO, xpToNext } from '../data/balance';
import type { Game } from './game';

export function addXp(g: Game, amount: number): void {
  const h = g.hero;
  if (h.level >= HERO.maxLevel) return;
  h.xp += amount;
  while (h.level < HERO.maxLevel && h.xp >= xpToNext(h.level)) {
    h.xp -= xpToNext(h.level);
    h.level++;
    g.recomputeStats();
    h.hp = h.stats.maxHp;
    g.bus.emit('levelUp', { level: h.level, x: h.x, y: h.y });
  }
  if (h.level >= HERO.maxLevel) h.xp = 0;
}
