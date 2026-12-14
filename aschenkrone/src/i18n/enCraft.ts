// Texts of Brann's forge and Oswin's fittings in English.
import type { Material, Materials } from '../data/crafting';
import type { FitStat } from '../data/fittings';
import type { Texts } from './de';

const MATERIALS: Record<Material, { one: string; many: string }> = {
  asche: { one: 'ash', many: 'ash' },
  kerne: { one: 'ember core', many: 'ember cores' },
};

const mat = (k: Material, n: number): string => `${n} ${n === 1 ? MATERIALS[k].one : MATERIALS[k].many}`;

const signed = (v: number): string => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;

const FIT_FX: Record<FitStat, (v: number) => string> = {
  light: (v) => `${signed(v)} m light`,
  glutMax: (v) => `${signed(v)} maximum ember`,
  decayPct: (v) => (v > 0 ? `Ember fades ${v}% faster` : `Ember fades ${-v}% slower`),
  sparkPct: (v) => (v > 0 ? `Sparks give ${v}% more ember` : `Sparks give ${-v}% less ember`),
  brazierPct: (v) => (v > 0 ? `Braziers give ${v}% more ember` : `Braziers give ${-v}% less ember`),
  shadowPct: (v) => (v > 0 ? `Shadow spawn comes ${v}% less often` : `Shadow spawn comes ${-v}% more often`),
  costPct: (v) => `${signed(-v)}% ember cost`,
  hitGlut: (v) => `${signed(v)} ember per hit`,
};

export const CRAFT_EN: Texts['craft'] = {
  forge: {
    title: 'Brann’s Forge',
    open: 'To the forge',
    pickHint: 'Right-click an item – in the inventory or one you wear – to lay it on the anvil.',
    pickTip: 'Right-click: lay it on the anvil',
    ttTries: (n: number) => `Reforged ${n}× by Brann`,
    none: 'The anvil is empty.',
    reforge: 'Reforge',
    noAffixes: 'There is nothing on this to reforge. Brann only works on items with properties.',
    chooseAffix: 'Choose the property Brann should forge anew. After the first try it stays that one; the others stay as they are.',
    fixed: 'Brann now works only on the marked property.',
    fixedTag: 'in work',
    ceiling: (lvl: number) => `New values as on loot of item level ${lvl}.`,
    uniqueStays: 'The emberforged effect stays untouched.',
    cost: (c: string) => `Cost: ${c}`,
    go: 'Reforge',
    tries: (n: number) => `Reforged ${n}× – every try costs more.`,
    offers: 'Brann puts before you:',
    keep: 'Keep the old property',
    reforged: (name: string) => `${name}: forged anew`,
    kept: (name: string) => `${name}: old property kept`,
    salvage: 'Salvage',
    salvageInfo: 'Salvaging gives ash; rare and emberforged items also give ember cores. There are no shards for it.',
    salvageOne: (got: string) => `Salvage: ${got}`,
    salvageWorn: 'Brann will not salvage what you are wearing.',
    bulk: (n: number) => `Salvage all common and magic items (${n})`,
    salvaged: (n: number, got: string) => (n === 1 ? `Salvaged: ${got}` : `${n} items salvaged: ${got}`),
    salvagedOne: (name: string, got: string) => `${name} salvaged: ${got}`,
    have: 'In stock',
  },
  lamp: {
    title: 'Oswin’s Workbench',
    open: 'Fit the lantern',
    intro: 'A fitting changes how your lantern burns – never only for the better. The old fitting is lost when you change it.',
    lantern: 'Your lantern',
    noLantern: 'You are not carrying a lantern.',
    none: 'no fitting',
    current: 'fitted',
    locked: (n: number) => `from floor ${n}`,
    done: (name: string) => `Fitting set: ${name}`,
    tooltip: (name: string) => `Fitting: ${name}`,
  },
  materials: MATERIALS,
  fittings: {
    weiteLinse: 'Wide Lens',
    schwererDocht: 'Heavy Wick',
    funkenfaenger: 'Spark Catcher',
    rauchglas: 'Smoked Glass',
    glutkammer: 'Ember Chamber',
    sparbrenner: 'Lean Burner',
  },
  fitFx: FIT_FX,
  cost: (c: Partial<Materials> & { shards?: number }): string => {
    const parts: string[] = [];
    if (c.asche) parts.push(mat('asche', c.asche));
    if (c.kerne) parts.push(mat('kerne', c.kerne));
    if (c.shards) parts.push(`${c.shards} shards`);
    return parts.join(' · ');
  },
  gain: (m: Partial<Materials>): string => {
    const parts: string[] = [];
    if (m.asche) parts.push(`+${mat('asche', m.asche)}`);
    if (m.kerne) parts.push(`+${mat('kerne', m.kerne)}`);
    return parts.join(' · ');
  },
};
