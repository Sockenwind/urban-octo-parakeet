// Texts of the hero book in English: talents and ember runes.
import { KEYSTONE_PARAMS as K, type TalentId } from '../data/talents';
import { RUNE_PARAMS as R, RUNES, type RuneId } from '../data/runes';
import type { Texts } from './de';
import type { TalentText } from './deHero';

/** 0.3 → "0.3" */
const n1 = (v = 0): string => String(Math.round(v * 10) / 10);
const pct = (share: number): string => `${Math.round(share * 100)}%`;

export const TALENT_TEXTS_EN: Texts['talents'] = {
  zaeheHaut: { name: 'Tough Hide', text: (v) => `+${v.lifePct}% maximum life` },
  eisenhaut: { name: 'Iron Skin', text: (v) => `+${v.armorPct}% armor` },
  sturmbrecher: { name: 'Stormbreaker', text: (v) => `Shield Charge: −${v.chargeCd} s cooldown, with a shield it stuns ${n1(v.chargeStun)} s longer` },
  feldscher: { name: 'Field Surgeon', text: (v) => `Healing potions also heal ${v.potionHealPct}% of your life` },
  aschenmantel: { name: 'Mantle of Ash', text: (v) => `Ash Cry: +${v.shoutArmorPct}% more armor, lasts ${v.shoutTime} s longer` },
  standhaft: { name: 'Steadfast', text: (v) => `−${v.dmgTakenPct}% damage taken` },
  letzteBastion: {
    name: 'Last Bastion',
    text: () => `A deadly blow leaves you standing with 1 life and makes you invulnerable for ${K.bastionInvuln} s. At most once every ${K.bastionCooldown} s.`,
  },
  eiserneWacht: { name: 'Iron Watch', text: () => `Below ${pct(K.wachtBelow)} life: +${pct(K.wachtArmor)} armor and ${pct(K.wachtRegenPct)} life per second.` },
  glutherz: { name: 'Ember Heart', text: (v) => `+${v.glutMax} maximum ember` },
  funkenflug: { name: 'Flying Sparks', text: (v) => `+${v.glutPerHit} ember per hit` },
  feuersbrunst: { name: 'Conflagration', text: (v) => `Flame Whirl: +${n1(v.whirlRadius)} m radius, +${v.whirlDmgPct}% damage` },
  schwelbrand: { name: 'Smolder', text: (v) => `Burning: +${v.burnDmgPct}% damage, +${v.burnDurPct}% duration` },
  sparflamme: { name: 'Low Flame', text: (v) => `−${v.glutCostPct}% ember cost` },
  sonnenkern: { name: 'Sun Core', text: (v) => `Ember Nova: +${v.novaDmgPct}% damage, −${v.novaCd} s cooldown` },
  aschenphoenix: {
    name: 'Ash Phoenix',
    text: () => `Ember Nova gives back ${pct(K.phoenixGlut)} of the ember spent and heals ${pct(K.phoenixHeal)} of your life.`,
  },
  flammenmeer: { name: 'Sea of Flames', text: () => `Burning enemies take +${pct(K.flammenmeerMult)} damage from your attacks.` },
  wucht: { name: 'Heft', text: (v) => `+${v.dmgPct}% weapon damage` },
  falkenauge: { name: 'Falcon Eye', text: (v) => `+${v.critChance}% critical hit chance` },
  raserei: { name: 'Frenzy', text: (v) => `+${v.atkSpeedPct}% attack speed` },
  henkershand: { name: 'Headsman’s Hand', text: (v) => `+${v.critDmg}% critical damage` },
  blutdurst: { name: 'Bloodthirst', text: (v) => `${v.leech}% life leech` },
  brecher: { name: 'Breaker', text: (v) => `+${v.dmgVsVuln}% damage against vulnerable and stunned enemies` },
  todesstoss: { name: 'Death Blow', text: () => `Enemies below ${pct(K.todesBelow)} life take +${pct(K.todesMult)} damage.` },
  blutrausch: { name: 'Blood Rush', text: () => `Every enemy you slay gives you +${pct(K.rauschSpeed)} attack speed for ${K.rauschTime} s.` },
} satisfies Record<TalentId, TalentText>;

const RUNE_TEXTS_EN = {
  sog: { name: 'Undertow', text: `Pulls enemies up to ${n1(R.sogReach)} m outside the whirl into its middle.` },
  feuerspur: { name: 'Fire Trail', text: `Leaves burning ground behind for ${R.spurTime} s.` },
  ascheschild: { name: 'Ash Shield', text: `+${pct(R.shieldPerHit)} armor per enemy hit for ${R.shieldTime} s (at most +${pct(R.shieldMax)}).` },
  erdstoss: { name: 'Earthshock', text: `The impact hits everything within ${R.erdRadius} m for +${pct(R.erdMult - 1)} damage.` },
  glutfaehrte: { name: 'Ember Wake', text: `The charge leaves a trail that burns for ${R.faehrteTime} s.` },
  funkenschlag: { name: 'Spark Strike', text: `+${R.funkenGlut} ember per enemy hit.` },
  laehmend: { name: 'Crippling Cry', text: `Stuns every enemy in reach for ${n1(R.laehmStun)} s.` },
  glutruf: { name: 'Ember Call', text: `+${R.rufGlut} ember per enemy in reach (at most +${R.rufMax}).` },
  kampfruf: { name: 'Battle Cry', text: `You deal +${pct(R.kampfMult)} damage for ${R.kampfTime} s.` },
  sonnenfeuer: { name: 'Sunfire', text: `Sets the enemies hit on fire for ${R.sonneTime} s.` },
  buendel: { name: 'Focused Ember', text: `Spends only ${pct(R.buendelShare)} of your ember; every point hits for +${pct(R.buendelMult - 1)} damage.` },
  flaechenbrand: { name: 'Wildfire', text: `Radius ${R.flaecheRadius} m instead of 6 m.` },
} satisfies Record<RuneId, { name: string; text: string }>;

export const HERO_BOOK_EN: Texts['heroBook'] = {
  title: 'Hero Book',
  tabTalents: 'Talents',
  tabRunes: 'Ember Runes',
  keyHint: 'T: Hero Book · Esc: close',
  branches: { bollwerk: 'Bulwark', flamme: 'Flame', zorn: 'Wrath' },
  branchHints: {
    bollwerk: 'Life, armor, Shield Charge, Ash Cry',
    flamme: 'Ember, burning, Flame Whirl, Ember Nova',
    zorn: 'Weapon damage, critical hits, speed',
  },
  points: (n: number) => (n === 1 ? '1 free talent point' : `${n} free talent points`),
  spent: (n: number) => `${n} points`,
  rank: (r: number, m: number) => `Rank ${r}/${m}`,
  keystone: 'Keystone',
  now: 'Now',
  next: 'Next rank',
  needs: (n: number, branch: string) => `Opens with ${n} points in ${branch}.`,
  learn: 'Learn',
  maxed: 'Mastered',
  noPoints: 'No free talent points – every level brings one.',
  choose: 'Choose a talent.',
  learned: (name: string, r: number) => `${name} · rank ${r}`,
  newPoint: 'New talent point – T opens the Hero Book.',
  pointsHint: (n: number) => `${n} · T`,
  resetOffer: (cost: number) => `Redistribute talents (${cost} shards)`,
  resetDone: 'Your talent points are free again.',
  resetConfirm: 'I will write your story anew. Every talent will be forgotten – the points stay yours.',
  resetYes: 'Write it anew',
  resetNo: 'Better not',
  runes: {
    texts: RUNE_TEXTS_EN,
    found: (name: string, skill: string) => `Ember rune found: ${name} (${skill})`,
    nowActive: 'It is active now.',
    stored: 'It lies in the rune book (T).',
    set: (name: string, skill: string) => `${skill}: ${name}`,
    none: 'No rune',
    active: 'active',
    missing: 'not found yet',
    skillLocked: (n: number) => `Skill from level ${n}`,
    count: (n: number) => `${n} of ${RUNES.length} ember runes found`,
    sources: 'Ember runes are left by the Pit Warden and the first elite of every zone, sometimes by other elite enemies too. The Chronicler rewards some quests with one.',
    label: 'Ember rune',
    pick: 'Choose a rune you have found to set it.',
  },
};
