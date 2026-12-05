// Texts of Brann's forge and Oswin's fittings (German), included in `T` (i18n/de.ts).
import type { Material, Materials } from '../data/crafting';
import type { FitStat, FittingId } from '../data/fittings';

export const MATERIAL_NAMES: Record<Material, { one: string; many: string }> = {
  asche: { one: 'Asche', many: 'Asche' },
  kerne: { one: 'Glutkern', many: 'Glutkerne' },
};

const mat = (k: Material, n: number): string => `${n} ${n === 1 ? MATERIAL_NAMES[k].one : MATERIAL_NAMES[k].many}`;

/** "3 Asche · 1 Glutkern · 40 Splitter" (zero amounts left out) */
export function costText(c: Partial<Materials> & { shards?: number }): string {
  const parts: string[] = [];
  if (c.asche) parts.push(mat('asche', c.asche));
  if (c.kerne) parts.push(mat('kerne', c.kerne));
  if (c.shards) parts.push(`${c.shards} Splitter`);
  return parts.join(' · ');
}

/** "+3 Asche · +1 Glutkern" */
export function gainText(m: Partial<Materials>): string {
  const parts: string[] = [];
  if (m.asche) parts.push(`+${mat('asche', m.asche)}`);
  if (m.kerne) parts.push(`+${mat('kerne', m.kerne)}`);
  return parts.join(' · ');
}

export const FORGE = {
  title: 'Branns Esse',
  open: 'Zur Esse',
  pickHint: 'Rechtsklick auf einen Gegenstand – im Inventar oder am Körper – legt ihn auf den Amboss.',
  pickTip: 'Rechtsklick: auf den Amboss legen',
  ttTries: (n: number) => `${n}× bei Brann umgeschmiedet`,
  none: 'Der Amboss ist leer.',
  reforge: 'Umschmieden',
  noAffixes: 'Daran gibt es nichts umzuschmieden. Brann arbeitet nur an Gegenständen mit Eigenschaften.',
  chooseAffix: 'Wähle die Eigenschaft, die Brann neu schmieden soll. Nach dem ersten Versuch bleibt es diese, die anderen bleiben, wie sie sind.',
  fixed: 'Brann arbeitet nur noch an der markierten Eigenschaft.',
  fixedTag: 'in Arbeit',
  ceiling: (lvl: number) => `Neue Werte wie bei Beute der Gegenstandsstufe ${lvl}.`,
  uniqueStays: 'Die glutgeschmiedete Wirkung bleibt unberührt.',
  cost: (c: string) => `Kosten: ${c}`,
  go: 'Umschmieden',
  tries: (n: number) => `${n}× umgeschmiedet – jeder Versuch kostet mehr.`,
  offers: 'Brann legt dir vor:',
  keep: 'Alte Eigenschaft behalten',
  reforged: (name: string) => `${name}: neu geschmiedet`,
  kept: (name: string) => `${name}: alte Eigenschaft behalten`,
  salvage: 'Zerlegen',
  salvageInfo: 'Zerlegen gibt Asche, seltene und glutgeschmiedete Gegenstände auch Glutkerne. Splitter gibt es dafür keine.',
  salvageOne: (got: string) => `Zerlegen: ${got}`,
  salvageWorn: 'Was du am Körper trägst, zerlegt Brann nicht.',
  bulk: (n: number) => `Alle gewöhnlichen und magischen zerlegen (${n})`,
  salvaged: (n: number, got: string) => (n === 1 ? `Zerlegt: ${got}` : `${n} Gegenstände zerlegt: ${got}`),
  salvagedOne: (name: string, got: string) => `${name} zerlegt: ${got}`,
  have: 'Vorrat',
};

export const FITTING_NAMES: Record<FittingId, string> = {
  weiteLinse: 'Weite Linse',
  schwererDocht: 'Schwerer Docht',
  funkenfaenger: 'Funkenfänger',
  rauchglas: 'Rauchglas',
  glutkammer: 'Glutkammer',
  sparbrenner: 'Sparbrenner',
};

const signed = (v: number): string => `${v > 0 ? '+' : '−'}${String(Math.abs(v)).replace('.', ',')}`;

/** One effect of a fitting as text. */
export const FIT_FX: Record<FitStat, (v: number) => string> = {
  light: (v) => `${signed(v)} m Licht`,
  glutMax: (v) => `${signed(v)} maximale Glut`,
  decayPct: (v) => (v > 0 ? `Glut verfällt ${v} % schneller` : `Glut verfällt ${-v} % langsamer`),
  sparkPct: (v) => (v > 0 ? `Funken geben ${v} % mehr Glut` : `Funken geben ${-v} % weniger Glut`),
  brazierPct: (v) => (v > 0 ? `Glutschalen geben ${v} % mehr Glut` : `Glutschalen geben ${-v} % weniger Glut`),
  shadowPct: (v) => (v > 0 ? `Schattenbrut kommt ${v} % seltener` : `Schattenbrut kommt ${-v} % öfter`),
  costPct: (v) => `${signed(-v)} % Glutkosten`,
  hitGlut: (v) => `${signed(v)} Glut pro Treffer`,
};

export const LAMP = {
  title: 'Oswins Werkbank',
  open: 'Laterne fassen',
  intro: 'Eine Fassung ändert, wie deine Laterne brennt – nie nur zum Guten. Die alte Fassung geht beim Wechsel verloren.',
  lantern: 'Deine Laterne',
  noLantern: 'Du trägst keine Laterne.',
  none: 'keine Fassung',
  current: 'eingesetzt',
  locked: (n: number) => `ab Ebene ${n}`,
  done: (name: string) => `Fassung eingesetzt: ${name}`,
  tooltip: (name: string) => `Fassung: ${name}`,
};
