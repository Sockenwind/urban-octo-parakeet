export type Quality = 'low' | 'high';

export interface AppConfig {
  seed: number | null;
  floor: number;
  debug: boolean;
  scene: 'game' | 'gallery' | 'intro';
  shot: string | null;
  quality: Quality;
  /** auto: play once on first start; on: always; off: never (tests). */
  intro: 'auto' | 'on' | 'off';
}

export function readConfig(search: string = typeof location !== 'undefined' ? location.search : ''): AppConfig {
  const p = new URLSearchParams(search);
  const seedRaw = p.get('seed');
  const seed = seedRaw !== null && seedRaw !== '' && Number.isFinite(Number(seedRaw)) ? Number(seedRaw) >>> 0 : null;
  const floor = Math.min(3, Math.max(1, Number(p.get('floor') ?? 1) || 1));
  const q = p.get('quality');
  return {
    seed,
    floor,
    debug: p.get('debug') === '1',
    scene: p.get('scene') === 'gallery' ? 'gallery' : p.get('scene') === 'intro' ? 'intro' : 'game',
    shot: p.get('shot'),
    quality: q === 'low' ? 'low' : 'high',
    intro: p.get('intro') === '0' ? 'off' : p.get('intro') === '1' ? 'on' : 'auto',
  };
}
