import type { EnemyTypeId } from '../data/enemies';
import type { GlutState } from '../data/balance';
import type { Item, Rarity } from '../items/types';

export type FxKind = 'ash' | 'blood' | 'wax' | 'shadow' | 'sparks' | 'fire';

export interface GameEvents {
  hit: { x: number; y: number; z: number; amount: number; crit: boolean; enemyId: number; fx: FxKind; fire: boolean; dirX: number; dirY: number };
  heroHurt: { amount: number; x: number; y: number };
  heroDeath: { x: number; y: number };
  death: { enemyId: number; type: EnemyTypeId; x: number; y: number; elite: boolean; fx: FxKind };
  swing: { kind: 'attack' | 'whirl' | 'charge' | 'shout' | 'nova' | 'roll'; x: number; y: number; facing: number };
  whirl: { x: number; y: number; radius: number };
  nova: { x: number; y: number; radius: number; power: number };
  shout: { x: number; y: number; radius: number };
  chargeEnd: { x: number; y: number };
  levelUp: { level: number; x: number; y: number };
  lootDrop: { dropId: number; rarity: Rarity; x: number; y: number };
  pickup: { item: Item };
  spark: { x: number; y: number };
  potionPickup: Record<string, never>;
  potion: Record<string, never>;
  brazierLit: { id: number; x: number; y: number; arena: boolean };
  brazierOut: { id: number };
  chestOpen: { id: number; x: number; y: number };
  exit: Record<string, never>;
  bossWake: Record<string, never>;
  bossPhase: { phase: number };
  bossStomp: { x: number; y: number; radius: number };
  victory: Record<string, never>;
  message: { text: string; kind?: 'info' | 'warn' | 'big' };
  shake: { amount: number };
  projectileFire: { x: number; y: number };
  projectileHit: { x: number; y: number; wall: boolean };
  shadowSpawn: { x: number; y: number };
  glutState: { state: GlutState; prev: GlutState };
  enemyAttack: { enemyId: number; type: EnemyTypeId; x: number; y: number };
  footstep: { x: number; y: number };
  fail: { reason: 'glut' | 'cooldown' | 'potions' | 'potionsFull' | 'hpFull' | 'inventory' };
  floorStart: { floor: number };
  equip: Record<string, never>;
}
