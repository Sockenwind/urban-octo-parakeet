import type * as THREE from 'three';
import type { EnemyTypeId } from '../data/enemies';
import type { NpcId } from '../data/hub';
import { ASCHLING, SCHATTENBRUT } from './models/act1Sculpt';
import { GLASENGEL, GLOCKENTRAEGER, WACHSGEWEIHTER } from './models/cathedralSculpt';
import { GEFALLENER, LEERENWANDLER, SONNENREST } from './models/coreSculpt';
import { ERLOSCHENER } from './models/extinctSculpt';
import { GRUBENVOGT } from './models/grubenvogtSculpt';
import { HERO } from './models/heroSculpt';
import { KERZENMOENCH } from './models/monkSculpt';
import { BRANN, CHRONISTIN, HEDDA, OSWIN } from './models/npcSculpt';
import { SALZGRAEBER } from './models/salzgraeberSculpt';
import { WACHSHEILIGE } from './models/saintSculpt';
import type { FigureSpec } from './sculpt';

/**
 * All sculpted figures. Imported by the main thread and by the meshing worker (`figureWorker.ts`), so nothing here
 * may touch the DOM or the renderer.
 */
export type FigureId = 'hero' | EnemyTypeId | NpcId;

export const SPECS: Record<FigureId, FigureSpec> = {
  hero: HERO,
  aschling: ASCHLING,
  salzgraeber: SALZGRAEBER,
  schattenbrut: SCHATTENBRUT,
  grubenvogt: GRUBENVOGT,
  wachsgeweihter: WACHSGEWEIHTER,
  glasengel: GLASENGEL,
  glockentraeger: GLOCKENTRAEGER,
  wachsheilige: WACHSHEILIGE,
  leerenwandler: LEERENWANDLER,
  sonnenrest: SONNENREST,
  erloschener: ERLOSCHENER,
  gefallener: GEFALLENER,
  kerzenmoench: KERZENMOENCH,
  hedda: HEDDA,
  brann: BRANN,
  oswin: OSWIN,
  chronistin: CHRONISTIN,
};

/** Meshes one figure: the expensive part (about 0.2–1.2 s), done once per figure type. */
export function sculptGeometry(id: FigureId): THREE.BufferGeometry {
  const spec = SPECS[id];
  const f = spec.skeleton();
  spec.sculpt(f);
  return f.geometry(spec.mesh);
}
