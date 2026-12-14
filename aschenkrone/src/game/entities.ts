import type { EliteAffixId, EnemyDef } from '../data/enemies';
import type { NpcId } from '../data/hub';
import type { SkillId } from '../data/skills';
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
}

export const newStatus = (): Status => ({ burnDps: 0, burnT: 0, stunT: 0, vulnT: 0, slowT: 0 });

export type HeroActionKind = 'attack' | 'whirl' | 'charge' | 'shout' | 'nova' | 'roll' | 'interact';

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
  /** Durchbruch: marks the enemies this charge has already gone through */
  mark?: number;
  /** Wanderfeuer: the whirl's second hit is done */
  again?: boolean;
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
  cooldowns: Record<SkillId, number> = { glutschlag: 0, flammenwirbel: 0, schildsturm: 0, aschenschrei: 0, glutnova: 0, rolle: 0 };
  invulnT = 0;
  shoutT = 0;
  lastHurt = -99;
  hurtFlash = 0;
  wachtCd = 0;
  splinterCount = 0;
  /** Mittagssonne: seconds until the light sets enemies alight again */
  noonT = 0;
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
  /** held by an elite's salt chains: slowed for … s */
  boundT = 0;
  moving = false;
  dead = false;
  deadT = 0;
  /** Distance walked – drives the walk cycle. */
  stride = 0;
  checkpoint: { x: number; y: number } | null = null;
}

export type EnemyState = 'idle' | 'alert' | 'chase' | 'attack' | 'flee' | 'dead' | 'spawn';
export type AttackPhase = 'none' | 'windup' | 'strike' | 'recover';
/** void walker: sinking into the dark; fallen bearer: aiming his shield charge, charging, catching himself */
export type CoreMove = 'blink' | 'aim' | 'dash' | 'halt';
export type BossMove = 'hammer' | 'stomp' | 'charge' | 'summon' | 'pour' | 'rain' | 'sweep' | 'gulp' | 'snuff';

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
  /** size against the type's model: elites are larger, the copies of a splitting elite smaller */
  scale = 1;
  /** turn speed (armored elites turn slowly, so their back can be reached) */
  turn = 1;
  /** the elite has been announced (enemy bar) since it noticed the hero */
  announced = false;
  /** fesselnd: seconds until the next chains */
  bindT = 0;
  /** inside the ward of a shielding elite (set every frame) */
  warded = false;
  /** Durchbruch: the last charge that went through this enemy */
  breakMark = 0;
  /** the core's enemies (game/coreFoes.ts): a move of their own under way, for how long, and when the next may come */
  special: CoreMove | null = null;
  specialT = 0;
  skillT = 1.5;
  /** where a void walker will rise; the direction of a shield charge */
  aimX = 0;
  aimY = 0;
  dashLeft = 0;
  dashHit = false;
  /** a sun remnant that burst by its own blow: no second burst when it dies */
  spent = false;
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
  /** wax fire (candle monks) or a shard of light (glass angels) */
  kind: 'wax' | 'glass';
  /** times it still bounces off a wall */
  bounces: number;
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
  /** the extinguished boss (game/extinct.ts): a lit arena brazier he stands by can be set off; one he put out or
   * that was set off stays cold a while and, lit again, refills no potions */
  primed?: boolean;
  coldT?: number;
  snuffed?: boolean;
}

/** Can the hero use this object right now? (Lit braziers lead back to the settlement, except in the arena.) */
export function canInteract(o: WorldObject): boolean {
  if (o.kind === 'brazier') return o.primed || (o.active ? !o.arena : !(o.coldT && o.coldT > 0));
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
  /** an elite's delayed blow: resolves once when the circle is full, even if its owner is gone */
  blast?: EliteBlast;
}

export interface EliteBlast {
  /** an elite's burst or chains, or a slain sun remnant's burst (game/coreFoes.ts) */
  kind: 'burst' | 'bind' | 'sun';
  dmg: number;
  level: number;
  done: boolean;
}
