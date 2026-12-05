import { TALENT_BY_ID, canLearn, respecCost, spentPoints, talentPoints, type LearnCheck, type TalentId } from '../data/talents';
import type { Game } from './game';

// Learning and unlearning talents (data and rules: data/talents.ts).

export const freePoints = (g: Game): number => talentPoints(g.hero.level) - spentPoints(g.hero.talents);

export function learnTalent(g: Game, id: TalentId): LearnCheck {
  const h = g.hero;
  const check = canLearn(h.talents, h.level, id);
  if (check !== 'ok') return check;
  const rank = (h.talents[id] ?? 0) + 1;
  h.talents[id] = Math.min(TALENT_BY_ID[id].maxRank, rank);
  g.recomputeStats();
  g.bus.emit('talentLearned', { id, rank });
  return 'ok';
}

/** Give back every talent point (the Chronicler rewrites the story for shards). */
export function resetTalents(g: Game): boolean {
  const h = g.hero;
  if (spentPoints(h.talents) === 0) return false;
  const cost = respecCost(h.level);
  if (h.shards < cost) {
    g.bus.emit('fail', { reason: 'shards' });
    return false;
  }
  h.shards -= cost;
  h.talents = {};
  g.recomputeStats();
  g.bus.emit('talentReset', { cost });
  return true;
}
