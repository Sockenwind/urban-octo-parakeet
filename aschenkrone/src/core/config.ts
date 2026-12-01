export type Quality = 'low' | 'high';

export interface AppConfig {
  seed: number | null;
  floor: number;
  debug: boolean;
  scene: 'game' | 'gallery';
  shot: string | null;
  quality: Quality;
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
    scene: p.get('scene') === 'gallery' ? 'gallery' : 'game',
    shot: p.get('shot'),
    quality: q === 'low' ? 'low' : 'high',
  };
}
