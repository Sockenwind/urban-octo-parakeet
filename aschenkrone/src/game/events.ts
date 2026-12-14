import type { EnemyTypeId } from '../data/enemies';
import type { Act } from '../data/floors';
import type { GlutState } from '../data/balance';
import type { Item, Rarity } from '../items/types';
import type { NpcId } from '../data/hub';
import type { QuestId } from '../data/quests';
import type { SkillId } from '../data/skills';
import type { RuneId, RuneSkill } from '../data/runes';
import type { TalentId } from '../data/talents';
import type { FittingId } from '../data/fittings';
import type { AchievementId } from '../data/achievements';
import type { Ending } from './game';

export type FailReason = 'glut' | 'life' | 'cooldown' | 'potions' | 'potionsFull' | 'hpFull' | 'inventory' | 'shards' | 'locked' | 'materials';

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
  /** a skill became usable (level up) */
  skillUnlocked: { skill: SkillId };
  lootDrop: { dropId: number; rarity: Rarity; x: number; y: number };
  pickup: { item: Item };
  spark: { x: number; y: number };
  potionPickup: Record<string, never>;
  potion: Record<string, never>;
  brazierLit: { id: number; x: number; y: number; arena: boolean };
  brazierOut: { id: number };
  chestOpen: { id: number; x: number; y: number };
  /** the hero used a lift (in the mine: deeper or back up; in the settlement: waypoints) */
  liftUse: { hub: boolean };
  /** the hero used a lit brazier (way back to the settlement) */
  brazierUse: { id: number };
  npcTalk: { npc: NpcId };
  /** the lift starts moving (sound) */
  depart: Record<string, never>;
  shards: { amount: number; x: number; y: number };
  trade: { kind: 'buy' | 'sell' | 'potion'; amount: number };
  bossWake: Record<string, never>;
  bossPhase: { phase: number };
  bossStomp: { x: number; y: number; radius: number };
  /** a boss fell: the end of an act */
  victory: { act: Act };
  message: { text: string; kind?: 'info' | 'warn' | 'big' };
  shake: { amount: number };
  projectileFire: { x: number; y: number; kind: 'wax' | 'glass' };
  projectileHit: { x: number; y: number; wall: boolean; kind: 'wax' | 'glass' };
  /** a glass shard glanced off a wall */
  projectileBounce: { x: number; y: number };
  /** a bell bearer slammed his bell down */
  bellPeal: { x: number; y: number; radius: number };
  heroStunned: { x: number; y: number; t: number };
  /** a shield caught a blow or missile coming from (srcX, srcY) */
  heroBlock: { x: number; y: number; srcX: number; srcY: number };
  /** the wax saint's attacks: a cone of molten wax, a candle crashing down, a wax pool melting away */
  waxPour: { x: number; y: number; angle: number; size: number };
  candleFall: { x: number; y: number; radius: number };
  waxMelt: { x: number; y: number };
  shadowSpawn: { x: number; y: number };
  /** an elite noticed the hero: the enemy bar announces it and its affixes */
  eliteAlert: { enemyId: number };
  /** a direct hit glanced off an armored elite's front */
  armorHit: { x: number; y: number; srcX: number; srcY: number };
  /** a bursting elite's circle went off */
  eliteBurst: { x: number; y: number; radius: number };
  /** a splitting elite fell apart into copies */
  eliteSplit: { x: number; y: number };
  /** salt chains closed on the hero */
  heroBound: { x: number; y: number; t: number };
  /** the core (act 3): a void walker sinks into the dark at (x, y) to rise at (toX, toY); it rose there */
  voidFade: { x: number; y: number; toX: number; toY: number };
  voidRise: { x: number; y: number };
  /** a sun remnant burst (its own blow, or a moment after it was slain) */
  sunBurst: { x: number; y: number; radius: number };
  /** a fallen bearer set off on his shield charge, or ran into the hero with it */
  knightDash: { x: number; y: number; angle: number };
  knightRam: { x: number; y: number };
  /** Der Erloschene (act 3 boss): swept his arm, drank the light around him, reached out at a brazier (tx, ty) */
  extinctSweep: { x: number; y: number; angle: number; size: number };
  extinctGulp: { x: number; y: number; radius: number; hx: number; hy: number };
  extinctSnuff: { x: number; y: number; tx: number; ty: number };
  /** an arena brazier was put out by him; one was set off by the knight against him; all fires went out at once */
  brazierSnuff: { id: number; x: number; y: number };
  brazierBlast: { x: number; y: number; radius: number };
  eclipse: { x: number; y: number };
  /** the Aschenkrone after the Extinguished fell: worn or broken */
  crownChoice: { ending: Ending };
  /** the knight set off into the Glutschächte (a new run) */
  shaftRun: { run: number };
  /** a run reached a new shaft depth, `time` seconds on shaft floors after it set off */
  shaftDepth: { run: number; depth: number; time: number; mods: number };
  /** the boss of a shaft floor fell: the lift down appeared where he stood */
  shaftBoss: { depth: number; boss: EnemyTypeId; x: number; y: number };
  /** glutgeschmiedete (V10): Glockenschlag struck all round, Sonnenweg sent a wave, a mirror shield struck back,
   * Lockruf pulled enemies in, Kopfgeld paid out */
  ringSwing: { x: number; y: number; radius: number };
  glutWave: { x: number; y: number; facing: number; length: number };
  mirror: { x: number; y: number; tx: number; ty: number };
  lure: { x: number; y: number; radius: number };
  bounty: { x: number; y: number };
  /** Herz des Erloschenen: the light of an enemy fallen in the dark flows to the knight */
  devour: { x: number; y: number; tx: number; ty: number };
  glutState: { state: GlutState; prev: GlutState };
  enemyAttack: { enemyId: number; type: EnemyTypeId; x: number; y: number };
  footstep: { x: number; y: number };
  /** `skill`: the skill that could not be used */
  fail: { reason: FailReason; skill?: SkillId };
  floorStart: { floor: number };
  /** a journal page was picked up (the UI shows it for reading) */
  pageFound: { page: number; x: number; y: number };
  /** pages handed to the Chronicler */
  pagesDelivered: { pages: number[]; shards: number; xp: number };
  questAccepted: { id: QuestId };
  /** a counted goal moved on (kills, elites) */
  questProgress: { id: QuestId; n: number; target: number };
  /** the goal of the current task is reached: back to the Chronicler */
  questReady: { id: QuestId };
  questDone: { id: QuestId; shards: number; xp: number; item: string | null };
  equip: Record<string, never>;
  /** a Glutrune went into the rune book (`active`: it is now the skill's rune) */
  runeFound: { rune: RuneId; active: boolean };
  runeDrop: { x: number; y: number };
  runeSet: { skill: RuneSkill; rune: RuneId | null };
  talentLearned: { id: TalentId; rank: number };
  talentReset: { cost: number };
  /** Brann: items salvaged, materials gained */
  salvage: { n: number; asche: number; kerne: number };
  /** Brann: a reforge was paid, the offers wait in `game.forgeOffer` */
  reforgeRoll: { uid: number };
  reforged: { uid: number; kept: boolean };
  /** Oswin: a fitting was set in the worn lantern */
  fittingSet: { fitting: FittingId };
  /** Letzte Bastion saved the knight from a deadly hit */
  bastion: { x: number; y: number };
  /** a profile achievement was unlocked (game/achievements.ts) */
  achievement: { id: AchievementId };
}
