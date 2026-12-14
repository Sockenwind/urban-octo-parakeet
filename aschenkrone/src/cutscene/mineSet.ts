import * as THREE from 'three';
import type { Rig } from '../art/kit';
import { candleLayout } from '../art/models/props';
import { buildEnemyRig } from '../render/actorViews';
import { LevelView } from '../render/levelView';
import type { Decor, FloorLayout } from '../world/dungeonGen';
import { FLOOR, TileMap, WALL } from '../world/tilemap';

export interface MineSet {
  group: THREE.Group;
  walkers: { rig: Rig; type: 'aschling' | 'salzgraeber' | 'schattenbrut'; x: number; z0: number; speed: number; delay: number }[];
  candles: THREE.Vector3[];
  flames: { x: number; y: number; z: number; s: number }[];
}

/** A straight mine gallery built with the game's own level renderer, plus approaching Aschlinge. */
export function buildMine(): MineSet {
  const W = 11;
  const H = 46;
  const map = new TileMap(W, H);
  map.t.fill(WALL);
  for (let y = 1; y < H - 1; y++) for (let x = 4; x <= 6; x++) map.set(x, y, FLOOR);
  for (let y = 16; y < 23; y++) for (let x = 1; x < 10; x++) map.set(x, y, FLOOR);
  const decor: Decor[] = [];
  for (let y = 3; y < 30; y += 5) {
    if (y >= 15 && y <= 23) continue;
    decor.push({ kind: 'beam', x: 4 - 0.08, y: y + 0.5, rot: Math.PI / 2, s: 1, v: y % 3 === 0 ? 1 : 0 });
    decor.push({ kind: 'beam', x: 7 + 0.08, y: y + 0.5, rot: -Math.PI / 2, s: 1, v: 0 });
  }
  for (let y = 1; y < H - 1; y++) decor.push({ kind: 'rail', x: 5.5, y: y + 0.5, rot: 0, s: 1, v: 0 });
  decor.push({ kind: 'candles', x: 4.35, y: 31.5, rot: 0.4, s: 1, v: 4 });
  decor.push({ kind: 'candles', x: 6.65, y: 12.5, rot: 1.2, s: 1, v: 3 });
  decor.push({ kind: 'crystal', x: 1.4, y: 16.4, rot: 0.3, s: 1.3, v: 1 });
  decor.push({ kind: 'crystal', x: 9.6, y: 22.6, rot: 2.1, s: 1.1, v: 2 });
  decor.push({ kind: 'bones', x: 6.4, y: 26.5, rot: 1, s: 1, v: 1 });
  decor.push({ kind: 'bones', x: 2.5, y: 21.4, rot: 2, s: 1, v: 0 });
  decor.push({ kind: 'barrel', x: 8.8, y: 16.6, rot: 0.3, s: 1, v: 0 });
  decor.push({ kind: 'crate', x: 1.7, y: 22.2, rot: 0.6, s: 1, v: 0 });
  decor.push({ kind: 'rubble', x: 4.6, y: 8.2, rot: 0, s: 1.2, v: 1 });
  const layout: FloorLayout = {
    seed: 0,
    index: 0,
    zone: 'stollen',
    map,
    rooms: [],
    start: { x: 5.5, y: 40 },
    startRoom: 0,
    exit: null,
    braziers: [],
    packs: [],
    chests: [],
    decor,
    themes: [],
    pillars: [],
    page: null,
    arena: null,
    arenaBraziers: [],
    bossSpawn: null,
    dist: new Int32Array(W * H),
  };
  const level = new LevelView(layout, []);
  const group = new THREE.Group();
  group.add(level.group);
  const walkers: MineSet['walkers'] = [];
  const add = (type: 'aschling' | 'salzgraeber' | 'schattenbrut', x: number, z0: number, speed: number, delay: number) => {
    const rig = buildEnemyRig(type);
    rig.root.scale.setScalar(rig.root.userData.baseScale ?? 1);
    rig.root.position.set(x, 0, z0);
    group.add(rig.root);
    walkers.push({ rig, type, x, z0, speed, delay });
  };
  add('aschling', 5.5, 10, 1.75, 0);
  add('aschling', 4.7, 7.5, 1.6, 0.4);
  add('aschling', 6.3, 6.8, 1.7, 0.9);
  add('salzgraeber', 5.2, 3.5, 1.15, 0.2);
  add('aschling', 4.9, 2.5, 1.8, 1.6);
  add('aschling', 6.1, 1.8, 1.7, 2.2);
  add('schattenbrut', 2.2, 19, 0.6, 0);
  const candles: THREE.Vector3[] = [];
  for (const d of decor) {
    if (d.kind !== 'candles') continue;
    for (const c of candleLayout(d.v)) {
      const cx = c.x * Math.cos(d.rot) + c.z * Math.sin(d.rot);
      const cz = -c.x * Math.sin(d.rot) + c.z * Math.cos(d.rot);
      candles.push(new THREE.Vector3(d.x + cx, c.h + 0.05, d.y + cz));
    }
  }
  return { group, walkers, candles, flames: level.flames };
}
