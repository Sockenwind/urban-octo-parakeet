import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFigureMaterial } from '../art/figureMaterial';
import { FigureBuilder, box, cone, cyl, extrude, placed, sphere, type Rig } from '../art/kit';
import { buildBrazier, buildLift, railGeometry } from '../art/models/props';
import { valueNoise, seededRandom } from '../art/noise';
import { PAL } from '../art/palette';
import { makeTerrain } from './terrain';

export interface VillageSet {
  group: THREE.Group;
  brazier: Rig;
  fire: THREE.Vector3;
  windows: THREE.Vector3[];
  chimneys: THREE.Vector3[];
  lanterns: THREE.Vector3[];
  lift: THREE.Vector3;
}

const SHINGLE = 0x2a1d18;

function houseGeometry(v: number): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const R = 'root';
  const w = 3.2 + v * 0.4;
  const d = 3.0;
  b.add(R, box(w, 1.3, d), v % 2 ? PAL.stone : PAL.stoneLight, { pos: [0, 0.65, 0] });
  b.add(R, box(w - 0.1, 1.3, d - 0.1), v % 2 ? PAL.wood : PAL.woodLight, { pos: [0, 1.95, 0] });
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) b.add(R, box(0.16, 1.3, 0.16), PAL.wood, { pos: [x, 1.95, d / 2 - 0.05] });
  b.add(R, extrude([[-w / 2 - 0.35, 0], [w / 2 + 0.35, 0], [0, 1.7]], d + 0.5), SHINGLE, { pos: [0, 2.6, 0] });
  b.add(R, box(0.75, 1.15, 0.08), 0x120c0a, { pos: [0.6, 0.58, d / 2 + 0.02] });
  b.add(R, box(0.55, 0.45, 0.06), PAL.emberLight, { pos: [-0.8, 1.95, d / 2 + 0.03], glow: 1.4 });
  b.add(R, box(0.06, 0.5, 0.08), PAL.wood, { pos: [-0.8, 1.95, d / 2 + 0.06] });
  b.add(R, box(0.5, 1.4, 0.5), PAL.stoneDark, { pos: [w / 2 - 0.6, 3.6, -0.5] });
  return b.buildStatic();
}

function folkGeometry(v: number, lantern: boolean): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const R = 'root';
  const robe = [0x3a2c2a, 0x2e2a33, 0x3d2a1e][v % 3];
  b.add(R, cone(0.34, 1.45, 6), robe, { pos: [0, 0.72, 0] });
  b.add(R, sphere(0.17, 6, 4), robe, { pos: [0, 1.52, 0] });
  b.add(R, sphere(0.12, 5, 3), 0x0e0a08, { pos: [0, 1.5, 0.08] });
  if (lantern) {
    b.add(R, box(0.04, 0.4, 0.04), PAL.iron, { pos: [0.28, 1.0, 0.2], rot: [0.4, 0, 0] });
    b.add(R, box(0.12, 0.15, 0.12), PAL.brass, { pos: [0.28, 0.82, 0.32] });
    b.add(R, sphere(0.05, 4, 3), PAL.flame, { pos: [0.28, 0.82, 0.32], glow: 3 });
  }
  return b.buildStatic();
}

function postGeometry(): THREE.BufferGeometry {
  const b = new FigureBuilder();
  b.add('root', cyl(0.18, 0.22, 3.2, 6), PAL.wood, { pos: [0, 1.6, 0] });
  b.add('root', cone(0.2, 0.5, 6), PAL.wood, { pos: [0, 3.45, 0] });
  return b.buildStatic();
}

function entranceGeometry(): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(0.5, 4.6, 0.5), PAL.wood, { pos: [-2.4, 2.3, 0] });
  b.add(R, box(0.5, 4.6, 0.5), PAL.wood, { pos: [2.4, 2.3, 0] });
  b.add(R, box(5.6, 0.6, 0.6), PAL.woodLight, { pos: [0, 4.75, 0] });
  b.add(R, box(5.0, 4.6, 0.2), 0x020202, { pos: [0, 2.3, -3.5] });
  b.add(R, box(4.4, 4.4, 3.4), 0x050404, { pos: [0, 2.2, -1.9] });
  for (const x of [-2.4, 2.4]) {
    b.add(R, box(0.05, 0.6, 0.05), PAL.iron, { pos: [x, 3.9, 0.45] });
    b.add(R, box(0.22, 0.3, 0.22), PAL.brass, { pos: [x, 3.5, 0.45] });
    b.add(R, sphere(0.08, 4, 3), PAL.flame, { pos: [x, 3.5, 0.45], glow: 3 });
  }
  return b.buildStatic();
}

/** "Letzte Flamme": houses around the great fire bowl, a cliff with the mine entrance and the lift. */
export function buildVillage(): VillageSet {
  const group = new THREE.Group();
  const fire = new THREE.Vector3(0, 3.6, -3);
  // ground with the cliff behind it (notch for the mine entrance at x≈0)
  const ground = makeTerrain({
    x0: -110,
    x1: 110,
    z0: -60,
    z1: 90,
    seg: 140,
    seed: 31,
    scale: 18,
    height: (x, z, n) => {
      const r = Math.hypot(x, z - 5);
      let h = n * 1.1 + Math.max(0, r - 30) * 0.18 * n;
      const cliff = Math.min(1, Math.max(0, (-z - 13.4) / 3));
      h += cliff * (7 + n * 9 + valueNoise(x / 9, z / 9, 100000, 5) * 5);
      return h;
    },
  });
  group.add(ground);

  const parts: THREE.BufferGeometry[] = [];
  const windows: THREE.Vector3[] = [];
  const chimneys: THREE.Vector3[] = [];
  const rnd = seededRandom(17);
  const houses = 10;
  for (let i = 0; i < houses; i++) {
    const a = -Math.PI * 0.82 + (i / (houses - 1)) * Math.PI * 1.64 + (rnd() - 0.5) * 0.12;
    const r = 15 + rnd() * 6;
    const x = Math.sin(a) * r;
    const z = 4 + Math.cos(a) * r;
    if (z < -9) continue;
    // front (local +z) faces the fire
    const rot = Math.atan2(fire.x - x, fire.z - z);
    const v = i % 3;
    parts.push(placed(houseGeometry(v), x, 0, z, rot, 1));
    const w = 3.2 + v * 0.4;
    const toWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(x + lx * Math.cos(rot) + lz * Math.sin(rot), ly, z - lx * Math.sin(rot) + lz * Math.cos(rot));
    windows.push(toWorld(-0.8, 1.95, 1.56));
    chimneys.push(toWorld(w / 2 - 0.6, 4.4, -0.5));
  }
  // palisade
  const post = postGeometry();
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * 0.62 + (i / 45) * Math.PI * 1.24;
    const r = 27 + Math.sin(i * 1.7) * 0.3;
    const x = Math.sin(a) * r;
    const z = 4 + Math.cos(a) * r;
    parts.push(placed(post, x, 0, z, rnd() * 3, 0.9 + rnd() * 0.25));
  }
  // villagers around the fire, facing it
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + (i / 9) * Math.PI * 1.6 + (rnd() - 0.5) * 0.3;
    const r = 6.2 + rnd() * 2.5;
    const x = fire.x + Math.sin(a) * r;
    const z = fire.z + Math.cos(a) * r;
    if (x > -1.5 && z > -1) continue; // keep the hero's spot and the camera path free
    parts.push(placed(folkGeometry(i, i % 3 === 0), x, 0, z, Math.atan2(fire.x - x, fire.z - z), 0.95 + rnd() * 0.15));
  }
  parts.push(placed(entranceGeometry(), 0, 0, -13.2, 0, 1));
  const rail = railGeometry();
  for (let z = -15; z < -5; z++) parts.push(placed(rail, 0, 0.02, z + 0.5, 0, 1));
  const merged = mergeGeometries(parts, false);
  const mesh = new THREE.Mesh(merged, makeFigureMaterial({ roughness: 0.88, metalness: 0.05 }));
  group.add(mesh);

  const brazier = buildBrazier();
  brazier.root.scale.setScalar(3.2);
  brazier.root.position.set(fire.x, 0, fire.z);
  group.add(brazier.root);

  const lift = buildLift();
  const liftPos = new THREE.Vector3(7, 0, -10.6);
  lift.root.position.copy(liftPos);
  lift.root.rotation.y = -0.35;
  lift.root.scale.setScalar(1.25);
  group.add(lift.root);

  return {
    group,
    brazier,
    fire,
    windows,
    chimneys,
    lanterns: [new THREE.Vector3(-2.4, 3.5, -12.75), new THREE.Vector3(2.4, 3.5, -12.75)],
    lift: liftPos,
  };
}
