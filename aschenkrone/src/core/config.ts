import { isClassId, type ClassId } from '../data/classes';

export type Quality = 'low' | 'high';

export interface AppConfig {
  seed: number | null;
  /** null: normal start in the settlement (with save game); 0: settlement; 1–6: straight into the mine (tests). */
  floor: number | null;
  debug: boolean;
  scene: 'game' | 'gallery' | 'intro';
  shot: string | null;
  quality: Quality;
  /** auto: play once on first start; on: always; off: never (tests). */
  intro: 'auto' | 'on' | 'off';
  /** class of a test start (?class=weberin); null: chosen at "Neues Spiel" */
  cls: ClassId | null;
}

export function readConfig(search: string = typeof location !== 'undefined' ? location.search : ''): AppConfig {
  const p = new URLSearchParams(search);
  const seedRaw = p.get('seed');
  const seed = seedRaw !== null && seedRaw !== '' && Number.isFinite(Number(seedRaw)) ? Number(seedRaw) >>> 0 : null;
  const floorRaw = p.get('floor');
  const floor = floorRaw === null || floorRaw === '' ? null : Math.min(12, Math.max(0, Math.floor(Number(floorRaw)) || 0));
  const q = p.get('quality');
  return {
    seed,
    floor,
    debug: p.get('debug') === '1',
    scene: p.get('scene') === 'gallery' ? 'gallery' : p.get('scene') === 'intro' ? 'intro' : 'game',
    shot: p.get('shot'),
    quality: q === 'low' ? 'low' : 'high',
    intro: p.get('intro') === '0' ? 'off' : p.get('intro') === '1' ? 'on' : 'auto',
    cls: isClassId(p.get('class')) ? (p.get('class') as ClassId) : null,
  };
}
