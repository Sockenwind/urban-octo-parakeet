import type { EliteAffixId, EnemyDef } from '../data/enemies';
import type { NpcId } from '../data/hub';
import { noCooldowns, type SkillId } from '../data/skills';
import type { ClassId } from '../data/classes';
import type { TalentRanks } from '../data/talents';
import { noMaterials, type Materials } from '../data/crafting';
import type { RuneId, RuneSkill } from '../data/runes';
import type { Item, Slot } from '../items/types';
import type { HeroStats } from '../items/stats';

export interface Status {
  burnDps: number;
  burnT: number;
  stunT: number;
  vulnT: number;
  /** wax-sworn: fire softens the wax, they move at half speed for … s */
  slowT: number;
  /** dazzled by the weaver's flash: slower and more vulnerable for … s */
  dazzleT: number;
}

export const newStatus = (): Status => ({ burnDps: 0, burnT: 0, stunT: 0, vulnT: 0, slowT: 0, dazzleT: 0 });

/** knight: whirl, charge, shout, nova; weaver: leap, prism, noon; both: attack (swing or needle), roll, interact */
export type HeroActionKind = 'attack' | 'whirl' | 'charge' | 'shout' | 'nova' | 'leap' | 'prism' | 'noon' | 'roll' | 'interact';

export interface HeroAction {
  kind: HeroActionKind;
  t: number;
  dur: number;
  /** Normalised time at which the action takes effect (hit frame). */
  fireAt: number;
  fired: boolean;
  /** After this normalised time a move command may cancel the action. */
  cancelAt: number;
  tx: number;
  ty: number;
  /** metres charged since the last patch of fire (Glutfährte) */
  trail?: number;
  targetId: number;
  data: number;
}

export type Intent =
  | { kind: 'none' }
  | { kind: 'move'; x: number; y: number }
  | { kind: 'attack'; targetId: number; held: boolean }
  | { kind: 'attackAt'; x: number; y: number }
  | { kind: 'pickup'; dropId: number }
  | { kind: 'interact'; objId: number };

export interface QueuedSkill {
  id: SkillId;
  x: number;
  y: number;
  targetId: number;
  t: number;
}

export class Hero {
  /** Ash Knight or Light Weaver (fixed for a game) */
  cls: ClassId = 'ritter';
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  facing = 0;
  /** facing at the start of the last step (rendering interpolates) */
  pfacing = 0;
  radius = 0.4;
  level = 1;
  xp = 0;
  hp = 1;
  glut = 60;
  potions = 3;
  potionCd = 0;
  /** currency "Splitter" */
  shards = 0;
  /** Brann's materials from salvaging: Asche and Glutkerne */
  materials: Materials = noMaterials();
  stats!: HeroStats;
  inventory: (Item | null)[] = new Array(40).fill(null);
  equipment: Record<Slot, Item | null> = { weapon: null, shield: null, helm: null, chest: null, boots: null, ring: null, lantern: null };
  action: HeroAction | null = null;
  path: { x: number; y: number }[] = [];
  pathGoal: { x: number; y: number } | null = null;
  repathT = 0;
  cooldowns: Record<SkillId, number> = noCooldowns();
  invulnT = 0;
  shoutT = 0;
  lastHurt = -99;
  hurtFlash = 0;
  wachtCd = 0;
  splinterCount = 0;
  /** learned talent ranks */
  talents: TalentRanks = {};
  /** Glutrunen found (rune book) and the active one per skill */
  runesFound: RuneId[] = [];
  runes: Partial<Record<RuneSkill, RuneId>> = {};
  /** Letzte Bastion ready again in … s */
  bastionCd = 0;
  /** Blutrausch: faster attacks for … s */
  frenzyT = 0;
  /** Kampfruf: more damage for … s */
  rageT = 0;
  /** Ascheschild: extra armor (share) for `ashShieldT` s */
  ashShield = 0;
  ashShieldT = 0;
  /** knocked off the feet by a bell's peal: no moving, no skills for … s */
  stunT = 0;
  // ---- the Light Weaver
  /** Sonnenstrahl: held (by the controller) at an aim point; burning right now; time to the next tick; length of each ray */
  beam = false;
  beamX = 0;
  beamY = 0;
  beamOn = false;
  beamTick = 0;
  beamLens = [0, 0, 0];
  /** seconds the beam has burnt without a break (Gebündeltes Licht) */
  beamHeld = 0;
  /** Prismenkranz: seconds left, prisms still whole (Bollwerk aus Glas), their angle, time to the next splinter needle */
  prismT = 0;
  prisms = 0;
  prismAngle = 0;
  prismShot = 0;
  prismTick = 0;
  /** Mittagsglut: seconds left at full light; time to the next Sonnenbrand tick */
  noonT = 0;
  noonTick = 0;
  moving = false;
  dead = false;
  deadT = 0;
  /** Distance walked – drives the walk cycle. */
  stride = 0;
  checkpoint: { x: number; y: number } | null = null;
}

export type EnemyState = 'idle' | 'alert' | 'chase' | 'attack' | 'flee' | 'dead' | 'spawn';
export type AttackPhase = 'none' | 'windup' | 'strike' | 'recover';
export type BossMove = 'hammer' | 'stomp' | 'charge' | 'summon' | 'pour' | 'rain';

export interface BossState {
  phase: 1 | 2 | 3;
  move: BossMove;
  awake: boolean;
  summonT: number;
  summonsLeft: number;
  chargeDirX: number;
  chargeDirY: number;
  chargeLeft: number;
  caged: boolean;
  /** the wax saint: next wax pool in … s, and how far from the arena's edge the wax has crept */
  waxT: number;
  waxSpread: number;
}

export class Enemy {
  id = 0;
  def!: EnemyDef;
  x = 0;
  y = 0;
  px = 0;
  py = 0;
  vx = 0;
  vy = 0;
  facing = 0;
  pfacing = 0;
  hp = 1;
  maxHp = 1;
  level = 1;
  dmg = 1;
  speed = 1;
  xp = 1;
  elite: EliteAffixId[] | null = null;
  alive = true;
  deadT = 0;
  state: EnemyState = 'idle';
  phase: AttackPhase = 'none';
  phaseT = 0;
  cooldown = 0;
  status = newStatus();
  inLight = false;
  /** 0 = lit, 1 = dark (smoothed for rendering). */
  dark = 0;
  hitFlash = 0;
  hitT = 0;
  packId = -1;
  summonT = 0;
  trailT = 0;
  telegraphId = 0;
  stride = 0;
  moving = false;
  wanderT = 0;
  homeX = 0;
  homeY = 0;
  boss: BossState | null = null;
  /** Shadow brood: seconds spent inside a brazier's light. */
  burnLight = 0;
  spawnT = 0;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  dmg: number;
  level: number;
  ttl: number;
  radius: number;
  alive: boolean;
  /** wax fire (candle monks), a shard of light (glass angels) or the weaver's needle */
  kind: 'wax' | 'glass' | 'light';
  /** times it still bounces off a wall */
  bounces: number;
  /** fired by the hero (or thrown back by a prism): hits enemies, `dmg` is the weapon damage multiplier */
  hero?: boolean;
  /** a basic-attack needle: scales with the weapon's swing and gives glut */
  basic?: boolean;
  /** Durchschlag: how many more enemies the needle passes through, and the one it just passed (not hit twice) */
  pierce?: number;
  lastHit?: number;
  /** the enemy that fired it (a prism throws it back there) */
  ownerId?: number;
}

export type ObjectKind = 'brazier' | 'chest' | 'exit' | 'npc' | 'page' | 'rune';

export interface WorldObject {
  id: number;
  kind: ObjectKind;
  x: number;
  y: number;
  radius: number;
  /** brazier lit / chest opened */
  active: boolean;
  /** arena braziers belong to the boss fight */
  arena: boolean;
  t: number;
  /** figure in the settlement (kind 'npc') */
  npc?: NpcId;
  /** facing for figures and props */
  rot?: number;
  /** journal page id (kind 'page'); `active` = picked up */
  page?: number;
  /** Glutrune lying on the ground (kind 'rune'); `active` = picked up */
  rune?: RuneId;
}

/** Can the hero use this object right now? (Lit braziers lead back to the settlement, except in the arena.) */
export function canInteract(o: WorldObject): boolean {
  if (o.kind === 'brazier') return !o.active || !o.arena;
  if (o.kind === 'chest' || o.kind === 'page' || o.kind === 'rune') return !o.active;
  return true;
}

export interface Drop {
  id: number;
  item: Item;
  x: number;
  y: number;
  t: number;
}

export type PickupKind = 'spark' | 'potion' | 'shards';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  t: number;
  homing: boolean;
  alive: boolean;
  /** shards in this pile */
  value: number;
}

export interface Hazard {
  id: number;
  x: number;
  y: number;
  r: number;
  dps: number;
  ttl: number;
  maxTtl: number;
  faction: 'hero' | 'enemy';
  tick: number;
  level: number;
  /** fire (default) or a pool of the wax saint's wax: it slows the hero, lit braziers melt it */
  kind?: 'fire' | 'wax';
}

export type TelegraphShape = 'circle' | 'cone' | 'line';

export interface Telegraph {
  id: number;
  shape: TelegraphShape;
  x: number;
  y: number;
  angle: number;
  /** radius (circle/cone) or length (line) */
  size: number;
  /** cone: full angle in radians; line: width in metres */
  width: number;
  t: number;
  dur: number;
  ownerId: number;
}
