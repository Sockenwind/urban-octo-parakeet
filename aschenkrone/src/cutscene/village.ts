import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFigureMaterial } from '../art/figureMaterial';
import { FigureBuilder, box, cone, cyl, extrude, placed, sphere, type Rig } from '../art/kit';
import { buildBrazier, buildLift, railGeometry } from '../art/models/props';
import { valueNoise } from '../art/noise';
import { villagePlan, type HousePlan, type VillagePlan } from '../data/hub';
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

export function houseGeometry(v: number): THREE.BufferGeometry {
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

export function folkGeometry(v: number, lantern: boolean): THREE.BufferGeometry {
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

export function postGeometry(): THREE.BufferGeometry {
  const b = new FigureBuilder();
  b.add('root', cyl(0.18, 0.22, 3.2, 6), PAL.wood, { pos: [0, 1.6, 0] });
  b.add('root', cone(0.2, 0.5, 6), PAL.wood, { pos: [0, 3.45, 0] });
  return b.buildStatic();
}

export function entranceGeometry(): THREE.BufferGeometry {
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

/** Ground of the settlement with the cliff (mine entrance at x≈0) behind it. `flat` keeps the walkable area level. */
export function villageGround(flat = false): THREE.Mesh {
  return makeTerrain({
    x0: -110,
    x1: 110,
    z0: -60,
    z1: 90,
    seg: 140,
    seed: 31,
    scale: 18,
    height: (x, z, n) => {
      const r = Math.hypot(x, z - 5);
      let h = flat ? -0.04 - n * 0.12 + Math.max(0, r - 26) * 0.35 * n : n * 1.1;
      h += Math.max(0, r - 30) * 0.18 * n;
      const cliff = Math.min(1, Math.max(0, (-z - 13.4) / 3));
      h += cliff * (7 + n * 9 + valueNoise(x / 9, z / 9, 100000, 5) * 5);
      return h;
    },
  });
}

/** Window and chimney positions of a house (world space of the village). */
export function houseSpots(h: HousePlan): { window: THREE.Vector3; chimney: THREE.Vector3 } {
  const c = Math.cos(h.rot);
  const s = Math.sin(h.rot);
  const k = h.s;
  const toWorld = (lx: number, ly: number, lz: number) => new THREE.Vector3(h.x + (lx * c + lz * s) * k, ly * k, h.z + (-lx * s + lz * c) * k);
  const w = 3.2 + h.v * 0.4;
  return { window: toWorld(-0.8, 1.95, 1.56), chimney: toWorld(w / 2 - 0.6, 4.4, -0.5) };
}

/** Static geometry of the village plan: houses, palisade, villagers, mine entrance and rails. */
export function villageGeometry(plan: VillagePlan): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const h of plan.houses) parts.push(placed(houseGeometry(h.v), h.x, 0, h.z, h.rot, h.s));
  const post = postGeometry();
  for (const p of plan.posts) parts.push(placed(post, p.x, 0, p.z, p.rot, p.s));
  for (const f of plan.folk) parts.push(placed(folkGeometry(f.v, f.lantern), f.x, 0, f.z, f.rot, f.s));
  parts.push(placed(entranceGeometry(), plan.entrance.x, 0, plan.entrance.z, 0, 1));
  const rail = railGeometry();
  for (let z = plan.rails.z0; z < plan.rails.z1; z++) parts.push(placed(rail, plan.rails.x, 0.02, z + 0.5, 0, 1));
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/** "Letzte Flamme": houses around the great fire bowl, a cliff with the mine entrance and the lift. */
export function buildVillage(): VillageSet {
  const group = new THREE.Group();
  const plan = villagePlan();
  const fire = new THREE.Vector3(plan.fire.x, 3.6, plan.fire.z);
  group.add(villageGround());
  const mesh = new THREE.Mesh(villageGeometry(plan), makeFigureMaterial({ roughness: 0.88, metalness: 0.05 }));
  group.add(mesh);
  const spots = plan.houses.map(houseSpots);
  const windows = spots.map((s) => s.window);
  const chimneys = spots.map((s) => s.chimney);

  const brazier = buildBrazier();
  brazier.root.scale.setScalar(3.2);
  brazier.root.position.set(fire.x, 0, fire.z);
  group.add(brazier.root);

  const lift = buildLift();
  const liftPos = new THREE.Vector3(plan.lift.x, 0, plan.lift.z);
  lift.root.position.copy(liftPos);
  lift.root.rotation.y = plan.lift.rot;
  lift.root.scale.setScalar(plan.lift.s);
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
