import type { Rng } from '../core/rng';
import { AFFIXES, affixRange, tierForLevel } from '../data/affixes';
import { armorScale, weaponScale } from '../data/balance';
import { BASES, BASE_BY_ID } from '../data/bases';
import { BOSS_ONLY, UNIQUES } from '../data/uniques';
import { T } from '../i18n';
import type { AffixDef, BaseDef, Item, ItemAffix, Rarity, Slot, UniqueEffect } from './types';
import { RARITIES, SLOTS } from './types';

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
}

function pickBase(rng: Rng, ilvl: number, slot?: Slot): BaseDef {
  const s = slot ?? rng.weighted(SLOTS, (x) => SLOT_WEIGHT[x]);
  const eligible = BASES.filter((b) => b.slot === s && b.minLevel <= ilvl);
  return rng.pick(eligible.length ? eligible : BASES.filter((b) => b.slot === s));
}

function rollAffixes(rng: Rng, slot: Slot, ilvl: number, count: number, rarity: Rarity): ItemAffix[] {
  const maxPerKind = rarity === 'magic' ? 1 : 3;
  const pool: AffixDef[] = rng.shuffle(AFFIXES.filter((a) => a.slots.includes(slot)));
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

export function magicName(base: BaseDef, affixes: ItemAffix[]): string {
  const pre = affixes.find((a) => AFFIXES.find((d) => d.id === a.id)?.kind === 'prefix');
  const suf = affixes.find((a) => AFFIXES.find((d) => d.id === a.id)?.kind === 'suffix');
  const stem = (a: ItemAffix | undefined) => (a ? T.affixes[a.id as keyof typeof T.affixes].stem : null);
  return T.magicName(stem(pre), base.gender, T.bases[base.id as keyof typeof T.bases], stem(suf));
}

/** The two words of a rare name (every language has lists of the same length). */
export function rareParts(rng: Rng): [number, number] {
  return [rng.int(0, T.rareFirst.length - 1), rng.int(0, T.rareSecond.length - 1)];
}

/** An item's name in the current language, from its parts. */
export function itemName(it: Item): string {
  if (it.named) return T[it.named];
  if (it.unique) return T.uniques[it.unique].name;
  const base = BASE_BY_ID[it.base];
  if (it.rarity === 'rare' && it.rare) return T.rareFirst[it.rare[0]] + T.rareSecond[it.rare[1]];
  if (it.rarity === 'magic' && base) return magicName(base, it.affixes);
  return T.bases[it.base as keyof typeof T.bases] ?? it.name;
}

export function generateItem(rng: Rng, ilvl: number, opts: GenOpts = {}): Item {
  ilvl = Math.max(1, Math.round(ilvl));
  let rarity: Rarity = opts.rarity ?? 'common';
  let base: BaseDef;
  let unique: UniqueEffect | undefined = opts.unique;
  if (rarity === 'unique' || unique) {
    rarity = 'unique';
    if (!unique) {
      // a unique drops only once its base could: the act 2 ones stay in act 2
      const free = UNIQUES.filter((u) => (opts.allowBossUniques || !BOSS_ONLY.includes(u.id)) && BASE_BY_ID[u.base].minLevel <= ilvl);
      const pool = free.filter((u) => !opts.slot || u.slot === opts.slot);
      unique = rng.pick(pool.length ? pool : free.length ? free : UNIQUES.filter((u) => !BOSS_ONLY.includes(u.id))).id;
    }
    base = BASE_BY_ID[UNIQUES.find((u) => u.id === unique)!.base];
  } else {
    base = opts.base ? BASE_BY_ID[opts.base] : pickBase(rng, ilvl, opts.slot);
  }
  const [cmin, cmax] = AFFIX_COUNT[rarity];
  const count = rarity === 'magic' ? (rng.chance(MAGIC_SECOND_AFFIX) ? 2 : 1) : rng.int(cmin, cmax);
  const affixes = count ? rollAffixes(rng, base.slot, ilvl, count, rarity) : [];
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
  if (base.glutMax !== undefined) item.glutMax = base.glutMax;
  if (rarity === 'rare') item.rare = rareParts(rng);
  item.name = itemName(item);
  return item;
}

export function startWeapon(): Item {
  return {
    uid: nextUid(),
    base: 'kurzschwert',
    slot: 'weapon',
    rarity: 'common',
    ilvl: 1,
    name: T.startWeapon,
    named: 'startWeapon',
    affixes: [],
    dmgMin: 5,
    dmgMax: 9,
    seed: 17,
  };
}

export function startShield(): Item {
  return { uid: nextUid(), base: 'holzschild', slot: 'shield', rarity: 'common', ilvl: 1, name: T.startShield, named: 'startShield', affixes: [], armor: 3, block: 12, seed: 29 };
}

export function startLantern(): Item {
  return { uid: nextUid(), base: 'grubenlampe', slot: 'lantern', rarity: 'common', ilvl: 1, name: T.startLantern, named: 'startLantern', affixes: [], glutMax: 0, seed: 23 };
}

/** Rough score used for "best loot" in the victory statistics. */
export function itemScore(it: Item): number {
  const r = { common: 0, magic: 10, rare: 25, unique: 60 }[it.rarity];
  return r + it.ilvl * 2 + it.affixes.reduce((s, a) => s + a.tier * 3, 0);
}
