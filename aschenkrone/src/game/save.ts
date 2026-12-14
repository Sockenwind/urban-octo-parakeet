import { AFFIX_BY_ID } from '../data/affixes';
import { HERO } from '../data/balance';
import { BASE_BY_ID } from '../data/bases';
import { actStart, floorDef } from '../data/floors';
import { PAGE_COUNT } from '../data/pages';
import { QUESTS } from '../data/quests';
import { RUNES, RUNE_BY_ID, RUNE_SKILLS, type RuneId, type RuneSkill } from '../data/runes';
import { TALENTS, ranksValid, type TalentRanks } from '../data/talents';
import { ZONES, type ZoneId } from '../data/floors';
import { NEW_QUEST_STATE, type QuestState } from './quests';
import type { ShaftProgress } from './shafts';
import { isShaft, shaftDepth } from '../data/shafts';
import { UNIQUES } from '../data/uniques';
import { FITTING_BY_ID, type FittingId } from '../data/fittings';
import { noMaterials, type Materials } from '../data/crafting';
import { isTwoHanded } from '../items/inventory';
import { itemName, reserveUids, startShield } from '../items/itemGen';
import { LANGS, textsOf } from '../i18n';
import type { Item, ItemAffix, Rarity, Slot } from '../items/types';
import { RARITIES, SLOTS, START_ITEMS } from '../items/types';
import type { Game, Portal, Progress } from './game';

/** Bump when the format changes and add a migration in `parseSave`. */
export const SAVE_VERSION = 7;

export interface SaveData {
  version: number;
  savedAt: number;
  seed: number;
  /** where the hero was when the game was saved (0 = settlement); loading always starts in the settlement */
  floor: number;
  hero: {
    level: number;
    xp: number;
    glut: number;
    potions: number;
    shards: number;
    /** Brann's materials (V5) */
    materials: Materials;
    inventory: (Item | null)[];
    equipment: Record<Slot, Item | null>;
    talents: TalentRanks;
    runesFound: RuneId[];
    runes: Partial<Record<RuneSkill, RuneId>>;
  };
  progress: Progress;
  portal: Portal | null;
  stats: { kills: number; deaths: number; time: number; best: Item | null };
}

export function makeSave(g: Game): SaveData {
  const h = g.hero;
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    seed: g.seed,
    floor: g.floor,
    hero: {
      level: h.level,
      xp: Math.floor(h.xp),
      glut: Math.round(h.glut),
      potions: h.potions,
      shards: h.shards,
      materials: { ...h.materials },
      inventory: h.inventory.map((i) => (i ? { ...i } : null)),
      equipment: { ...h.equipment },
      talents: { ...h.talents },
      runesFound: [...h.runesFound],
      runes: { ...h.runes },
    },
    progress: copyProgress(g.progress),
    portal: g.portal ? { ...g.portal } : null,
    stats: { kills: g.stats.kills, deaths: g.stats.deaths, time: Math.round(g.stats.time), best: g.stats.best },
  };
}

function copyProgress(p: Progress): Progress {
  return { ...p, pages: [...p.pages], delivered: [...p.delivered], quest: { ...p.quest }, runeZones: [...p.runeZones], shaft: { ...p.shaft } };
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

/** Validate one item from untrusted JSON; returns null for anything unknown or broken. */
export function validateItem(x: unknown): Item | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const base = typeof o.base === 'string' ? BASE_BY_ID[o.base] : undefined;
  if (!base) return null;
  const rarity = o.rarity as Rarity;
  if (!RARITIES.includes(rarity)) return null;
  const uid = num(o.uid, 1, 1e12);
  const ilvl = num(o.ilvl, 1, 100);
  if (uid === null || ilvl === null || typeof o.name !== 'string') return null;
  const affixes: ItemAffix[] = [];
  if (Array.isArray(o.affixes))
    for (const a of o.affixes) {
      const r = a as Record<string, unknown>;
      if (typeof r.id !== 'string' || !AFFIX_BY_ID[r.id]) continue;
      const value = num(r.value, -1000, 1000);
      const tier = num(r.tier, 1, 4);
      if (value === null || tier === null) continue;
      affixes.push({ id: r.id, value, tier });
    }
  const item: Item = { uid, base: base.id, slot: base.slot, rarity, ilvl, name: o.name.slice(0, 80), affixes, seed: num(o.seed, 0, 2 ** 32) ?? 1 };
  if (typeof o.unique === 'string' && UNIQUES.some((u) => u.id === o.unique)) item.unique = o.unique as Item['unique'];
  const dmgMin = num(o.dmgMin, 1, 10000);
  const dmgMax = num(o.dmgMax, 1, 10000);
  if (base.weapon) {
    if (dmgMin === null || dmgMax === null) return null;
    item.dmgMin = dmgMin;
    item.dmgMax = Math.max(dmgMin, dmgMax);
  }
  const armor = num(o.armor, 0, 10000);
  if (armor !== null) item.armor = armor;
  if (base.shield) item.block = num(o.block, 0, 100) ?? base.shield.block;
  const glutMax = num(o.glutMax, 0, 1000);
  if (glutMax !== null) item.glutMax = glutMax;
  const forged = num(o.forged, 0, affixes.length - 1);
  if (forged !== null && Number.isInteger(forged)) {
    item.forged = forged;
    item.reforges = Math.floor(num(o.reforges, 1, 1e6) ?? 1);
  }
  if (base.slot === 'lantern' && typeof o.fitting === 'string' && o.fitting in FITTING_BY_ID) item.fitting = o.fitting as FittingId;
  nameParts(item, o);
  item.name = itemName(item);
  return item;
}

/** The parts of an item's name; saves from before V13 only had the German name, so it is looked up in each language. */
function nameParts(item: Item, o: Record<string, unknown>): void {
  const texts = LANGS.map(textsOf);
  const named = START_ITEMS.find((k) => k === o.named) ?? START_ITEMS.find((k) => texts.some((t) => t[k] === o.name));
  if (named) item.named = named;
  if (item.rarity !== 'rare') return;
  const n1 = texts[0].rareFirst.length;
  const n2 = texts[0].rareSecond.length;
  const r = o.rare;
  if (Array.isArray(r) && Number.isInteger(r[0]) && Number.isInteger(r[1]) && r[0] >= 0 && r[0] < n1 && r[1] >= 0 && r[1] < n2) {
    item.rare = [r[0], r[1]];
    return;
  }
  for (const t of texts)
    for (let i = 0; i < n1; i++)
      if (item.name.startsWith(t.rareFirst[i])) {
        const j = t.rareSecond.indexOf(item.name.slice(t.rareFirst[i].length));
        if (j >= 0) {
          item.rare = [i, j];
          return;
        }
      }
  item.rare = [item.seed % n1, Math.floor(item.seed / n1) % n2];
}

/** A list of distinct journal page ids from untrusted JSON. */
function pageIds(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  const out: number[] = [];
  for (const x of v) {
    const id = num(x, 0, PAGE_COUNT - 1);
    if (id !== null && Number.isInteger(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** The Chronicler's task chain from untrusted JSON (older saves: from the start). */
function questState(v: unknown): QuestState {
  const q = (v ?? {}) as Record<string, unknown>;
  const index = num(q.index, 0, QUESTS.length);
  if (index === null || !Number.isInteger(index)) return { ...NEW_QUEST_STATE };
  const accepted = q.accepted === true && index < QUESTS.length;
  return { index, accepted, count: accepted ? Math.floor(num(q.count, 0, 1e6) ?? 0) : 0, ready: accepted && q.ready === true };
}

/** Learned talents from untrusted JSON; ranks that do not fit the level or the tree are given back. */
function talentRanks(v: unknown, level: number): TalentRanks {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const r: TalentRanks = {};
  for (const d of TALENTS) {
    const n = num(o[d.id], 1, d.maxRank);
    if (n !== null && Number.isInteger(n)) r[d.id] = n;
  }
  return ranksValid(r, level) ? r : {};
}

function runeIds(v: unknown): RuneId[] {
  if (!Array.isArray(v)) return [];
  const out: RuneId[] = [];
  for (const x of v) if (typeof x === 'string' && RUNES.some((r) => r.id === x) && !out.includes(x as RuneId)) out.push(x as RuneId);
  return out;
}

function activeRunes(v: unknown, found: RuneId[]): Partial<Record<RuneSkill, RuneId>> {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out: Partial<Record<RuneSkill, RuneId>> = {};
  for (const skill of RUNE_SKILLS) {
    const id = o[skill];
    if (typeof id === 'string' && found.includes(id as RuneId) && RUNE_BY_ID[id as RuneId].skill === skill) out[skill] = id as RuneId;
  }
  return out;
}

function materials(v: unknown): Materials {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const m = noMaterials();
  for (const k of Object.keys(m) as (keyof Materials)[]) m[k] = Math.floor(num(o[k], 0, 1e6) ?? 0);
  return m;
}

/** The shafts' state (V12): missing in older saves. */
function shaftProgress(v: unknown): ShaftProgress {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const int = (x: unknown) => Math.floor(num(x, 0, 1e9) ?? 0);
  const depth = int(o.depth);
  return { run: int(o.run), depth, time: num(o.time, 0, 1e9) ?? 0, clock: num(o.clock, 0, 1e9) ?? 0, best: Math.max(depth, int(o.best)), bosses: int(o.bosses) };
}

function zoneIds(v: unknown): ZoneId[] {
  if (!Array.isArray(v)) return [];
  return v.filter((z, i): z is ZoneId => typeof z === 'string' && z in ZONES && v.indexOf(z) === i);
}

/** Validate (and migrate) a save from untrusted JSON. Returns null if it can't be used. */
export function parseSave(x: unknown): SaveData | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  // version 1 (V1): no shards, no progress – the floor reached becomes the deepest waypoint
  // version 2 (V2): three floors with the boss on floor 3 – the boss now waits on floor 6, so it counts as alive again
  // version 3 (V3): no talents and Glutrunen yet – every point is free to spend, the rune book is empty
  // version 4 (V4): no materials, no reforged items, no lantern fittings yet
  // version 5 (V5–V7): only act 1 – a slain pit warden unlocks the first waypoint of the cathedral
  // version 6 (V8): no shield slot – the knight always carried one, so a one-handed fighter gets the old wooden shield
  if (typeof o.version !== 'number' || !Number.isInteger(o.version) || o.version < 1 || o.version > SAVE_VERSION) return null;
  const seed = num(o.seed, 0, 2 ** 32);
  const floor = num(o.floor, 0, 99);
  const h = o.hero as Record<string, unknown> | undefined;
  if (seed === null || floor === null || !h || typeof h !== 'object') return null;
  const level = num(h.level, 1, HERO.maxLevel);
  if (level === null) return null;
  const inventory: (Item | null)[] = new Array(40).fill(null);
  if (Array.isArray(h.inventory)) h.inventory.slice(0, 40).forEach((it, i) => (inventory[i] = it ? validateItem(it) : null));
  const equipment = {} as Record<Slot, Item | null>;
  const eq = (h.equipment ?? {}) as Record<string, unknown>;
  for (const s of SLOTS) {
    const it = eq[s] ? validateItem(eq[s]) : null;
    equipment[s] = it && it.slot === s ? it : null;
  }
  if (equipment.shield && isTwoHanded(equipment.weapon)) equipment.shield = null;
  if (o.version < 7 && !equipment.shield && !isTwoHanded(equipment.weapon)) {
    // a uid of its own, above every loaded item's
    const top = Math.max(0, ...[...inventory, ...Object.values(equipment)].map((it) => it?.uid ?? 0));
    equipment.shield = { ...startShield(), uid: top + 1 };
  }
  const st = (o.stats ?? {}) as Record<string, unknown>;
  const pr = (o.progress ?? {}) as Record<string, unknown>;
  const place = floor === 0 ? 0 : floorDef(floor).index;
  const pages = pageIds(pr.pages);
  const bossKilled = o.version >= 3 && pr.bossKilled === true;
  // the wax saint exists since version 6 (V8)
  const saintKilled = o.version >= 6 && pr.saintKilled === true;
  // the pit warden opens the way to act 2, the wax saint the way to act 3 – also for saves from before those existed
  const opened = saintKilled ? actStart(3) : bossKilled ? actStart(2) : 1;
  const maxFloor = Math.max(floorDef(Math.max(1, num(pr.maxFloor, 1, 99) ?? place)).index, opened);
  const po = o.portal as Record<string, unknown> | null | undefined;
  const runesFound = runeIds(h.runesFound);
  const pf = po ? num(po.floor, 1, 1e6) : null;
  const shaft = shaftProgress(pr.shaft);
  const ending = pr.ending === 'worn' || pr.ending === 'broken' ? pr.ending : null;
  // a way back into the shafts leads to a floor of the current run it had reached
  const portalOk = pf !== null && (pf <= maxFloor || (isShaft(pf) && ending === 'broken' && shaftDepth(pf) <= shaft.depth));
  const pb = po ? num(po.brazier, 0, 99) : null;
  const pd = po ? num(po.descent, 0, 1e9) : null;
  return {
    version: SAVE_VERSION,
    savedAt: num(o.savedAt, 0, 1e15) ?? 0,
    seed,
    floor: place,
    hero: {
      level: Math.floor(level),
      xp: num(h.xp, 0, 1e9) ?? 0,
      glut: num(h.glut, 0, 1000) ?? HERO.glutStart,
      potions: Math.floor(num(h.potions, 0, HERO.potionsMax) ?? HERO.potionsStart),
      shards: Math.floor(num(h.shards, 0, 1e9) ?? 0),
      materials: materials(h.materials),
      inventory,
      equipment,
      talents: talentRanks(h.talents, Math.floor(level)),
      runesFound,
      runes: activeRunes(h.runes, runesFound),
    },
    progress: {
      maxFloor: Math.max(maxFloor, place),
      bossKilled,
      saintKilled,
      kingKilled: pr.kingKilled === true,
      ending,
      descent: Math.floor(num(pr.descent, 0, 1e9) ?? 0),
      hubVisits: Math.floor(num(pr.hubVisits, 0, 1e9) ?? 0),
      pages,
      delivered: pageIds(pr.delivered).filter((id) => pages.includes(id)),
      quest: questState(pr.quest),
      runeZones: zoneIds(pr.runeZones),
      shaft,
    },
    portal: portalOk && pf !== null && pb !== null && pd !== null ? { floor: isShaft(pf) ? Math.floor(pf) : floorDef(pf).index, brazier: Math.floor(pb), descent: Math.floor(pd) } : null,
    stats: {
      kills: num(st.kills, 0, 1e9) ?? 0,
      deaths: num(st.deaths, 0, 1e9) ?? 0,
      time: num(st.time, 0, 1e9) ?? 0,
      best: st.best ? validateItem(st.best) : null,
    },
  };
}

/** Put a loaded save into a fresh game (before `startHub`). */
export function applySave(g: Game, s: SaveData): void {
  const h = g.hero;
  h.shards = s.hero.shards;
  h.materials = { ...s.hero.materials };
  g.progress = copyProgress(s.progress);
  h.talents = { ...s.hero.talents };
  h.runesFound = [...s.hero.runesFound];
  h.runes = { ...s.hero.runes };
  h.level = s.hero.level;
  h.xp = s.hero.xp;
  h.inventory = s.hero.inventory.slice();
  h.equipment = { ...s.hero.equipment };
  h.potions = s.hero.potions;
  g.stats = { ...s.stats };
  let maxUid = 0;
  for (const it of [...h.inventory, ...Object.values(h.equipment), s.stats.best]) if (it) maxUid = Math.max(maxUid, it.uid);
  reserveUids(maxUid);
  g.recomputeStats();
  h.hp = h.stats.maxHp;
  h.glut = Math.min(h.stats.glutMax, Math.max(s.hero.glut, HERO.respawnGlut));
}

/** Restore the remembered brazier (after `startHub`, which clears it). */
export function applyPortal(g: Game, s: SaveData): void {
  g.portal = s.portal ? { ...s.portal } : null;
}
