import { HERO, xpToNext } from '../data/balance';
import { skillsUnlockedAt } from '../data/classes';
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
    for (const skill of skillsUnlockedAt(h.cls, h.level)) g.bus.emit('skillUnlocked', { skill });
  }
  if (h.level >= HERO.maxLevel) h.xp = 0;
}
