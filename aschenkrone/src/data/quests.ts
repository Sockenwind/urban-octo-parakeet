import type { EnemyTypeId } from './enemies';
import type { Rarity } from '../items/types';

// The Chronicler's tasks: a simple chain, one task at a time, accepted and handed in at her lectern.
// Act 1 ends with the pit warden, act 2 with the wax saint. Texts: `T.quests[id]`.

export type QuestId =
  | 'ersteSchicht'
  | 'verloreneWorte'
  | 'kerzenLoeschen'
  | 'tieferHinab'
  | 'gezeichnete'
  | 'grubenvogt'
  | 'dieTreppe'
  | 'scherbenlese'
  | 'stilleGlocken'
  | 'derChor'
  | 'wachsheilige';

export type QuestGoal =
  /** reach a floor (counts floors reached before, too) */
  | { kind: 'reachFloor'; floor: number }
  /** journal pages handed to the Chronicler (all so far) */
  | { kind: 'pages'; count: number }
  /** enemies of one type slain after accepting */
  | { kind: 'kill'; enemy: EnemyTypeId; count: number }
  /** elites slain after accepting */
  | { kind: 'elites'; count: number }
  /** the boss at the end of an act: the pit warden (1) or the wax saint (2) */
  | { kind: 'boss'; act: 1 | 2 };

export interface QuestReward {
  shards: number;
  /** share of `xpToNext(level)` */
  xpShare: number;
  /** an item of this rarity (item level of the deepest floor reached) */
  item?: Rarity;
  /** a Glutrune the hero has not found yet */
  rune?: boolean;
}

export interface QuestDef {
  id: QuestId;
  goal: QuestGoal;
  reward: QuestReward;
}

export const QUESTS: readonly QuestDef[] = [
  { id: 'ersteSchicht', goal: { kind: 'reachFloor', floor: 2 }, reward: { shards: 20, xpShare: 0.35 } },
  { id: 'verloreneWorte', goal: { kind: 'pages', count: 2 }, reward: { shards: 35, xpShare: 0.3, rune: true } },
  { id: 'kerzenLoeschen', goal: { kind: 'kill', enemy: 'kerzenmoench', count: 12 }, reward: { shards: 50, xpShare: 0.35, item: 'rare', rune: true } },
  { id: 'tieferHinab', goal: { kind: 'reachFloor', floor: 5 }, reward: { shards: 60, xpShare: 0.35, rune: true } },
  { id: 'gezeichnete', goal: { kind: 'elites', count: 4 }, reward: { shards: 80, xpShare: 0.4, item: 'rare', rune: true } },
  { id: 'grubenvogt', goal: { kind: 'boss', act: 1 }, reward: { shards: 120, xpShare: 0.35 } },
  // act 2 (the floor 7 waypoint opens with the pit warden's death, so the first goal lies one deeper)
  { id: 'dieTreppe', goal: { kind: 'reachFloor', floor: 8 }, reward: { shards: 140, xpShare: 0.3, rune: true } },
  { id: 'scherbenlese', goal: { kind: 'kill', enemy: 'glasengel', count: 15 }, reward: { shards: 160, xpShare: 0.35, item: 'rare' } },
  { id: 'stilleGlocken', goal: { kind: 'kill', enemy: 'glockentraeger', count: 6 }, reward: { shards: 180, xpShare: 0.35, rune: true } },
  { id: 'derChor', goal: { kind: 'reachFloor', floor: 11 }, reward: { shards: 200, xpShare: 0.35, item: 'rare', rune: true } },
  { id: 'wachsheilige', goal: { kind: 'boss', act: 2 }, reward: { shards: 260, xpShare: 0.35 } },
];

/** Tasks of act 1 (the first QUESTS entries): "Im Dienst der Chronistin" counts these. */
export const ACT1_QUESTS = 6;

/** How far a goal has to go (1 for yes/no goals). */
export function goalTarget(g: QuestGoal): number {
  switch (g.kind) {
    case 'reachFloor':
    case 'boss':
      return 1;
    default:
      return g.count;
  }
}
