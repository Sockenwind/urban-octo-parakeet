import * as THREE from 'three';
import { makeFigureMaterial } from './figureMaterial';
import { SPECS, sculptGeometry, type FigureId } from './figureSpecs';
import type { FigureResult } from './figureWorker';
import FigureWorker from './figureWorker?worker&inline';
import type { Rig } from './kit';
import type { ClassId } from '../data/classes';
import { setBody } from './sculpt';
import { DEFAULT_SHIELD, buildShieldGeometry, type ShieldLook } from './models/shields';

export type { FigureId };

/** The order the game needs its figures in: settlement, act 1, act 2. */
export const FIGURE_ORDER: readonly FigureId[] = ['hero', 'weberin', 'hedda', 'brann', 'oswin', 'chronistin', 'aschling', 'salzgraeber', 'kerzenmoench', 'schattenbrut', 'grubenvogt', 'wachsgeweihter', 'glasengel', 'glockentraeger', 'wachsheilige'];

/**
 * Sculpted figures at run time. Meshing a figure takes a moment, so `prepareFigures` hands it to a few workers in the
 * order the game will need them; a figure asked for before its worker is done is meshed right here instead – except
 * while `holdFigures` is on (behind the title screen): then its rig starts without a body and gets it from the worker.
 */

const cache = new Map<FigureId, THREE.BufferGeometry>();
const waiting = new Map<FigureId, (() => void)[]>();
const queue: FigureId[] = [];
interface Slot {
  worker: Worker;
  busy: FigureId | null;
}
let slots: Slot[] | null = null;
let broken = false;
let held = false;
/** Rigs built during the hold that still wait for their body, by figure. */
const bodiless = new Map<FigureId, THREE.SkinnedMesh[]>();
/** The body of a rig whose figure is not meshed yet: nothing to draw. */
const NO_BODY = new THREE.BufferGeometry();
NO_BODY.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1);

/** A new rig of a figure; all rigs of one figure share its geometry. */
export function buildFigure(id: FigureId): Rig {
  const spec = SPECS[id];
  const f = spec.skeleton();
  const later = held && !cache.has(id) && start();
  const rig = f.rig(later ? NO_BODY : geometryOf(id), makeFigureMaterial(spec.material), spec.height);
  if (later) {
    bodiless.set(id, [...(bodiless.get(id) ?? []), rig.meshes[0] as THREE.SkinnedMesh]);
    void prepareFigures([id]);
    // ahead of the figures nobody waits for yet, behind the ones built before
    const i = queue.indexOf(id);
    if (i > 0) {
      queue.splice(i, 1);
      const j = queue.findIndex((q) => !bodiless.has(q));
      queue.splice(j < 0 ? queue.length : j, 0, id);
    }
  }
  spec.finish?.(rig);
  return rig;
}

/** From now on, figures that are not meshed yet are built without a body (see above). */
export function holdFigures(): void {
  held = true;
}

/**
 * Ends the hold and resolves once every rig built during it has its body. After `maxMs` the bodies still missing are
 * meshed right here.
 */
export async function releaseFigures(maxMs = 8000): Promise<void> {
  held = false;
  const ids = [...bodiless.keys()];
  if (ids.length) await Promise.race([prepareFigures(ids), new Promise((r) => setTimeout(r, maxMs))]);
  for (const id of [...bodiless.keys()]) done(id, null);
}

/** The hero of a class (the Aschenritter by default), with a shield on the left arm unless `null`. */
export function buildHero(shield: ShieldLook | null = DEFAULT_SHIELD, cls: ClassId = 'ritter'): Rig {
  const rig = buildFigure(cls === 'weberin' ? 'weberin' : 'hero');
  if (shield) rig.sockets.shield.add(new THREE.Mesh(buildShieldGeometry(shield), rig.material));
  return rig;
}

function geometryOf(id: FigureId): THREE.BufferGeometry {
  let g = cache.get(id);
  if (!g) {
    g = sculptGeometry(id);
    done(id, g);
  }
  return g;
}

function done(id: FigureId, g: THREE.BufferGeometry | null): void {
  if (g && !cache.has(id)) cache.set(id, g);
  const i = queue.indexOf(id);
  if (i >= 0) queue.splice(i, 1);
  const rigs = bodiless.get(id);
  bodiless.delete(id);
  // without a body from the worker (it failed), the figure is meshed right here
  for (const mesh of rigs ?? []) setBody(mesh, geometryOf(id));
  for (const cb of waiting.get(id) ?? []) cb();
  waiting.delete(id);
}

/**
 * Meshes the figures in the background, in this order. Resolves once they are ready – or at once where workers
 * cannot run (then each figure is meshed when first built).
 */
export function prepareFigures(ids: readonly FigureId[]): Promise<void> {
  const todo = ids.filter((id) => !cache.has(id));
  if (!todo.length || !start()) return Promise.resolve();
  for (const id of todo) if (!queue.includes(id) && !slots!.some((s) => s.busy === id)) queue.push(id);
  const ready = todo.map((id) => new Promise<void>((resolve) => waiting.set(id, [...(waiting.get(id) ?? []), resolve])));
  pump();
  return Promise.all(ready).then(() => undefined);
}

function start(): boolean {
  if (slots) return true;
  if (broken || typeof Worker === 'undefined') return false;
  const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
  try {
    slots = Array.from({ length: n }, () => {
      const slot: Slot = { worker: new FigureWorker(), busy: null };
      slot.worker.onmessage = (e: MessageEvent<FigureResult>) => receive(slot, e.data);
      slot.worker.onerror = () => fail();
      return slot;
    });
  } catch {
    fail();
    return false;
  }
  return true;
}

/** Workers are blocked (e.g. by the page's security policy): everything is meshed on demand. */
function fail(): void {
  broken = true;
  for (const s of slots ?? []) s.worker.terminate();
  slots = null;
  for (const id of [...waiting.keys()]) done(id, null);
  queue.length = 0;
}

function pump(): void {
  for (const s of slots ?? []) {
    if (s.busy || !queue.length) continue;
    s.busy = queue.shift()!;
    s.worker.postMessage(s.busy);
  }
}

function receive(slot: Slot, r: FigureResult): void {
  slot.busy = null;
  let g: THREE.BufferGeometry | null = null;
  if (r.attrs && r.sphere) {
    g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(r.attrs)) g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(r.sphere[0], r.sphere[1], r.sphere[2]), r.sphere[3]);
  }
  done(r.id, g);
  pump();
}
