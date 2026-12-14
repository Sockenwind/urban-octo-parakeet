import { enemyLevelForFloor, xpToNext } from '../data/balance';
import { QUESTS, goalTarget, type QuestDef } from '../data/quests';
import { generateItem } from '../items/itemGen';
import { addToInventory } from '../items/inventory';
import type { Item } from '../items/types';
import type { Game, Progress } from './game';
import { dropItem } from './lootSystem';
import { undelivered } from './journal';
import { addXp } from './progression';
import { grantRune } from './runes';

// The Chronicler's task chain: progress from game events, accepted and handed in at her lectern.

export interface QuestState {
  /** index into QUESTS of the current task (QUESTS.length = all done) */
  index: number;
  accepted: boolean;
  /** counter for kill and elite goals (since accepting) */
  count: number;
  /** goal reached and the hero was told (avoids repeating the message) */
  ready: boolean;
}

export const NEW_QUEST_STATE: QuestState = { index: 0, accepted: false, count: 0, ready: false };

export function currentQuest(p: Progress): QuestDef | null {
  return QUESTS[p.quest.index] ?? null;
}

/** Progress towards the current goal: n of target. */
export function questProgress(p: Progress): { n: number; target: number } {
  const q = currentQuest(p);
  if (!q) return { n: 0, target: 1 };
  const g = q.goal;
  const target = goalTarget(g);
  let n = 0;
  if (g.kind === 'reachFloor') n = p.maxFloor >= g.floor ? 1 : 0;
  else if (g.kind === 'pages') n = p.delivered.length;
  else if (g.kind === 'boss') n = { 1: p.bossKilled, 2: p.saintKilled, 3: p.kingKilled }[g.act] ? 1 : 0;
  else n = p.quest.count;
  return { n: Math.min(n, target), target };
}

/** The current task is accepted and its goal reached: the Chronicler can reward it. */
export function questComplete(p: Progress): boolean {
  if (!p.quest.accepted || !currentQuest(p)) return false;
  const { n, target } = questProgress(p);
  return n >= target;
}

export function acceptQuest(g: Game): void {
  const q = currentQuest(g.progress);
  if (!q || g.progress.quest.accepted) return;
  g.progress.quest = { index: g.progress.quest.index, accepted: true, count: 0, ready: false };
  g.bus.emit('questAccepted', { id: q.id });
  checkReady(g);
}

export interface QuestRewardResult {
  shards: number;
  xp: number;
  item: Item | null;
}

/** Hand in the current task: reward, then the next task of the chain becomes available. */
export function turnInQuest(g: Game): QuestRewardResult | null {
  const p = g.progress;
  const q = currentQuest(p);
  if (!q || !questComplete(p)) return null;
  const h = g.hero;
  const r = q.reward;
  const xp = Math.round(xpToNext(h.level) * r.xpShare);
  h.shards += r.shards;
  addXp(g, xp);
  let item: Item | null = null;
  if (r.item) {
    item = generateItem(g.rng.loot, enemyLevelForFloor(Math.max(1, p.maxFloor)) + 1, { rarity: r.item });
    g.noteItem(item);
    if (!addToInventory(h, item)) dropItem(g, item, h.x, h.y);
  }
  if (r.rune) grantRune(g);
  p.quest = { index: p.quest.index + 1, accepted: false, count: 0, ready: false };
  g.bus.emit('questDone', { id: q.id, shards: r.shards, xp, item: item?.name ?? null });
  return { shards: r.shards, xp, item };
}

/** Something waits at the Chronicler: a new task, a finished task or pages to hand in. */
export function chroniclerHasNews(p: Progress): boolean {
  const q = currentQuest(p);
  return undelivered(p).length > 0 || (!!q && (!p.quest.accepted || questComplete(p)));
}

function checkReady(g: Game): void {
  const p = g.progress;
  const q = currentQuest(p);
  if (!q || p.quest.ready || !questComplete(p)) return;
  p.quest.ready = true;
  g.bus.emit('questReady', { id: q.id });
}

/** Follow the events that move the current task along (called once per game). */
export function trackQuests(g: Game): void {
  const bump = () => {
    const p = g.progress;
    if (p.quest.ready) return;
    p.quest.count++;
    const q = currentQuest(p)!;
    g.bus.emit('questProgress', { id: q.id, ...questProgress(p) });
    checkReady(g);
  };
  g.bus.on('death', (e) => {
    const p = g.progress;
    const q = currentQuest(p);
    if (!q || !p.quest.accepted) return;
    if ((q.goal.kind === 'kill' && q.goal.enemy === e.type) || (q.goal.kind === 'elites' && e.elite)) bump();
  });
  g.bus.on('floorStart', () => checkReady(g));
  g.bus.on('pagesDelivered', () => checkReady(g));
  g.bus.on('victory', () => checkReady(g));
}
