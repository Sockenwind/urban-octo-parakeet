import type { Rng } from '../core/rng';
import { AFFIXES, affixRange, tierForLevel } from '../data/affixes';
import { armorScale, weaponScale } from '../data/balance';
import { BASES, BASE_BY_ID } from '../data/bases';
import { BOSS_ONLY, UNIQUES } from '../data/uniques';
import { T } from '../i18n/de';
import type { AffixDef, BaseDef, Gender, Item, ItemAffix, Rarity, Slot, UniqueEffect } from './types';
import { RARITIES, SLOTS } from './types';
import type { ClassId } from '../data/classes';

let uidCounter = 1;
export const nextUid = () => uidCounter++;

/** Make sure freshly generated items never reuse uids of loaded ones. */
export function reserveUids(maxUsed: number): void {
  uidCounter = Math.max(uidCounter, Math.floor(maxUsed) + 1);
}

const SLOT_WEIGHT: Record<Slot, number> = { weapon: 26, shield: 12, helm: 15, chest: 15, boots: 15, ring: 14, lantern: 15 };

export const AFFIX_COUNT: Record<Rarity, [number, number]> = {
  common: [0, 0],
  magic: [1, 2],
  rare: [3, 4],
  unique: [3, 3],
};
/** Most blue items carry a single affix; only this share gets a second one (ENTSCHEIDUNGEN 66). */
export const MAGIC_SECOND_AFFIX = 0.25;

export function rollRarity(rng: Rng, weights: Record<Rarity, number>, minRarity: Rarity = 'common'): Rarity {
  const min = RARITIES.indexOf(minRarity);
  return rng.weighted(
    RARITIES.filter((_, i) => i >= min),
    (r) => weights[r],
  );
}

export interface GenOpts {
  rarity?: Rarity;
  slot?: Slot;
  base?: string;
  unique?: UniqueEffect;
  allowBossUniques?: boolean;
  /** weapons, off hands and uniques only for this class (none: any) */
  cls?: ClassId;
}

/** Can a hero of class `cls` find and wear things made on this base? */
export const fitsClass = (base: BaseDef, cls?: ClassId): boolean => !cls || !base.cls || base.cls === cls;

function pickBase(rng: Rng, ilvl: number, slot?: Slot, cls?: ClassId): BaseDef {
  const s = slot ?? rng.weighted(SLOTS, (x) => SLOT_WEIGHT[x]);
  const mine = BASES.filter((b) => b.slot === s && fitsClass(b, cls));
  const eligible = mine.filter((b) => b.minLevel <= ilvl);
  return rng.pick(eligible.length ? eligible : mine);
}

function rollAffixes(rng: Rng, base: BaseDef, ilvl: number, count: number, rarity: Rarity): ItemAffix[] {
  const maxPerKind = rarity === 'magic' ? 1 : 3;
  // a prism sits in the shield slot but never blocks
  const pool: AffixDef[] = rng.shuffle(AFFIXES.filter((a) => a.slots.includes(base.slot) && !(base.prism && a.stat === 'blockPct')));
  const out: ItemAffix[] = [];
  let pre = 0;
  let suf = 0;
  const tier = tierForLevel(ilvl);
  for (const a of pool) {
    if (out.length >= count) break;
    if (a.kind === 'prefix' && pre >= maxPerKind) continue;
    if (a.kind === 'suffix' && suf >= maxPerKind) continue;
    const [lo, hi] = affixRange(a, tier, rarity);
    out.push({ id: a.id, value: rng.int(lo, hi), tier });
    if (a.kind === 'prefix') pre++;
    else suf++;
  }
  // prefixes first, then suffixes, for a stable tooltip order
  out.sort((x, y) => (AFFIXES.find((a) => a.id === x.id)!.kind === 'prefix' ? 0 : 1) - (AFFIXES.find((a) => a.id === y.id)!.kind === 'prefix' ? 0 : 1));
  return out;
}

const ENDING: Record<Gender, string> = { m: 'er', f: 'e', n: 'es', pl: 'e' };

export function magicName(base: BaseDef, affixes: ItemAffix[]): string {
  const pre = affixes.find((a) => AFFIXES.find((d) => d.id === a.id)?.kind === 'prefix');
  const suf = affixes.find((a) => AFFIXES.find((d) => d.id === a.id)?.kind === 'suffix');
  const baseName = T.bases[base.id as keyof typeof T.bases];
  const parts: string[] = [];
  if (pre) parts.push(T.affixes[pre.id as keyof typeof T.affixes].stem + ENDING[base.gender]);
  parts.push(baseName);
  if (suf) parts.push(T.affixes[suf.id as keyof typeof T.affixes].stem);
  return parts.join(' ');
}

export function rareName(rng: Rng): string {
  return rng.pick(T.rareFirst) + rng.pick(T.rareSecond);
}

export function generateItem(rng: Rng, ilvl: number, opts: GenOpts = {}): Item {
  ilvl = Math.max(1, Math.round(ilvl));
  let rarity: Rarity = opts.rarity ?? 'common';
  let base: BaseDef;
  let unique: UniqueEffect | undefined = opts.unique;
  if (rarity === 'unique' || unique) {
    rarity = 'unique';
    if (!unique) {
      const forMe = (u: (typeof UNIQUES)[number]) => (!opts.cls || !u.cls || u.cls === opts.cls) && fitsClass(BASE_BY_ID[u.base], opts.cls);
      const pool = UNIQUES.filter((u) => (opts.allowBossUniques || !BOSS_ONLY.includes(u.id)) && (!opts.slot || u.slot === opts.slot) && forMe(u));
      unique = rng.pick(pool.length ? pool : UNIQUES.filter((u) => !BOSS_ONLY.includes(u.id) && forMe(u))).id;
    }
    base = BASE_BY_ID[UNIQUES.find((u) => u.id === unique)!.base];
  } else {
    base = opts.base ? BASE_BY_ID[opts.base] : pickBase(rng, ilvl, opts.slot, opts.cls);
  }
  const [cmin, cmax] = AFFIX_COUNT[rarity];
  const count = rarity === 'magic' ? (rng.chance(MAGIC_SECOND_AFFIX) ? 2 : 1) : rng.int(cmin, cmax);
  const affixes = count ? rollAffixes(rng, base, ilvl, count, rarity) : [];
  const item: Item = {
    uid: nextUid(),
    base: base.id,
    slot: base.slot,
    rarity,
    ilvl,
    name: '',
    affixes,
    seed: rng.nextU32(),
  };
  if (unique) item.unique = unique;
  if (base.weapon) {
    const sc = weaponScale(ilvl);
    item.dmgMin = Math.max(1, Math.round(base.weapon.min * sc));
    item.dmgMax = Math.max(item.dmgMin + 1, Math.round(base.weapon.max * sc));
  }
  if (base.armor) item.armor = Math.round(base.armor * armorScale(ilvl));
  if (base.shield) item.block = base.shield.block;
  if (base.prism) item.refract = rng.int(base.prism.refract[0], base.prism.refract[1]);
  if (base.glutMax !== undefined) item.glutMax = base.glutMax;
  item.name =
    rarity === 'unique'
      ? T.uniques[unique!].name
      : rarity === 'rare'
        ? rareName(rng)
        : rarity === 'magic'
          ? magicName(base, affixes)
          : T.bases[base.id as keyof typeof T.bases];
  return item;
}

export function startWeapon(cls: ClassId = 'ritter'): Item {
  const rod = cls === 'weberin';
  return {
    uid: nextUid(),
    base: rod ? 'weidenrute' : 'kurzschwert',
    slot: 'weapon',
    rarity: 'common',
    ilvl: 1,
    name: rod ? T.startRod : T.startWeapon,
    affixes: [],
    dmgMin: rod ? 4 : 5,
    dmgMax: rod ? 7 : 9,
    seed: 17,
  };
}

export function startShield(): Item {
  return { uid: nextUid(), base: 'holzschild', slot: 'shield', rarity: 'common', ilvl: 1, name: T.startShield, affixes: [], armor: 3, block: 12, seed: 29 };
}

/** The off hand a new hero starts with: the knight's wooden shield or the weaver's cracked salt prism. */
export function startOffhand(cls: ClassId = 'ritter'): Item {
  if (cls === 'ritter') return startShield();
  return { uid: nextUid(), base: 'salzprisma', slot: 'shield', rarity: 'common', ilvl: 1, name: T.startPrism, affixes: [], armor: 1, refract: 8, seed: 31 };
}

export function startLantern(): Item {
  return { uid: nextUid(), base: 'grubenlampe', slot: 'lantern', rarity: 'common', ilvl: 1, name: T.startLantern, affixes: [], glutMax: 0, seed: 23 };
}

/** Rough score used for "best loot" in the victory statistics. */
export function itemScore(it: Item): number {
  const r = { common: 0, magic: 10, rare: 25, unique: 60 }[it.rarity];
  return r + it.ilvl * 2 + it.affixes.reduce((s, a) => s + a.tier * 3, 0);
}
