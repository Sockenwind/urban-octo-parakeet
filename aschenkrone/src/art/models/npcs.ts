import * as THREE from 'three';
import type { HubPropKind, NpcId } from '../../data/hub';
import { makeFigureMaterial } from '../figureMaterial';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FigureBuilder, box, cone, cyl, dodeca, extrude, octa, placed, sphere, torus, type Rig } from '../kit';
import { PAL } from '../palette';
import { barrelGeometry, crateGeometry } from './props';

/** Joints shared by all figures of the settlement: body (hip), head, both arms. Faces +z. */
function skeleton(hip: number, shoulderY: number, shoulderX: number, neck: number): FigureBuilder {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, hip, 0]);
  b.joint('head', 'body', [0, neck, 0]);
  b.joint('armL', 'body', [-shoulderX, shoulderY, 0]);
  b.joint('armR', 'body', [shoulderX, shoulderY, 0]);
  return b;
}

function arms(b: FigureBuilder, sleeve: number, hand: number, len: number, thick: number): void {
  for (const arm of ['armL', 'armR']) {
    b.add(arm, box(thick, len * 0.5, thick), sleeve, { pos: [0, -len * 0.25, 0] });
    b.add(arm, box(thick * 0.92, len * 0.45, thick * 0.92), sleeve, { pos: [0, -len * 0.72, 0.02] });
    b.add(arm, sphere(thick * 0.55, 5, 3), hand, { pos: [0, -len - 0.02, 0.03] });
  }
}

/** Mutter Hedda: stout trader in skirt, shawl, apron and headscarf, keys at the belt. */
function hedda(): FigureBuilder {
  const b = skeleton(0.82, 0.5, 0.27, 0.66);
  b.add('root', cone(0.42, 0.95, 7), PAL.wine, { pos: [0, 0.47, 0] });
  b.add('root', box(0.42, 0.62, 0.04), PAL.linen, { pos: [0, 0.48, 0.25], rot: [-0.2, 0, 0] });
  b.add('body', cyl(0.27, 0.3, 0.56, 7), PAL.moss, { pos: [0, 0.24, 0] });
  b.add('body', cyl(0.33, 0.3, 0.14, 7), PAL.slate, { pos: [0, 0.48, 0] });
  b.add('body', box(0.36, 0.07, 0.3), PAL.leather, { pos: [0, -0.02, 0] });
  b.add('body', torus(0.07, 0.015, 3, 6), PAL.brass, { pos: [0.22, -0.08, 0.14], rot: [0.3, 0.6, 0] });
  b.add('body', box(0.12, 0.14, 0.08), PAL.leather, { pos: [-0.22, -0.1, 0.12] });
  b.add('head', sphere(0.15, 6, 5), PAL.skin, { pos: [0, 0.1, 0.01] });
  b.add('head', sphere(0.175, 6, 4), PAL.wine, { pos: [0, 0.14, -0.035], scale: [1, 1, 1.05] });
  b.add('head', box(0.2, 0.06, 0.05), PAL.wine, { pos: [0, 0.2, 0.1] });
  b.add('head', box(0.13, 0.03, 0.03), PAL.hair, { pos: [0, 0.12, 0.14] });
  arms(b, PAL.moss, PAL.skin, 0.58, 0.13);
  return b;
}

/** Brann, the smith: broad shoulders, leather apron, bare arms, heavy hammer in the right hand. */
function brann(): FigureBuilder {
  const b = skeleton(0.95, 0.6, 0.36, 0.76);
  for (const x of [-0.13, 0.13]) {
    b.add('root', box(0.19, 0.55, 0.21), PAL.slate, { pos: [x, 0.62, 0] });
    b.add('root', box(0.18, 0.38, 0.2), PAL.charcoal, { pos: [x, 0.2, 0.01] });
    b.add('root', box(0.2, 0.12, 0.32), PAL.leather, { pos: [x, 0.06, 0.05] });
  }
  b.add('body', cyl(0.3, 0.25, 0.68, 7), PAL.linen, { pos: [0, 0.32, 0] });
  b.add('body', box(0.5, 0.95, 0.05), PAL.leather, { pos: [0, 0.12, 0.25] });
  b.add('body', box(0.62, 0.22, 0.38), PAL.linen, { pos: [0, 0.6, 0] });
  b.add('body', box(0.44, 0.08, 0.3), PAL.leather, { pos: [0, -0.02, 0] });
  b.add('head', sphere(0.15, 6, 5), PAL.skin, { pos: [0, 0.1, 0.01] });
  b.add('head', sphere(0.16, 6, 4), PAL.hair, { pos: [0, 0.16, -0.04], scale: [1, 0.8, 1] });
  b.add('head', box(0.09, 0.32, 0.07), PAL.hair, { pos: [0, -0.04, -0.15], rot: [0.25, 0, 0] });
  b.add('head', box(0.18, 0.035, 0.04), PAL.charcoal, { pos: [0, 0.14, 0.14] });
  arms(b, PAL.skin, PAL.skin, 0.62, 0.16);
  b.add('armL', box(0.18, 0.16, 0.18), PAL.leather, { pos: [0, -0.52, 0.02] });
  b.add('armR', box(0.18, 0.16, 0.18), PAL.leather, { pos: [0, -0.52, 0.02] });
  // hammer: handle along the forearm's z, head at the far end
  b.add('armR', box(0.05, 0.05, 0.55), PAL.woodLight, { pos: [0, -0.64, 0.24] });
  b.add('armR', box(0.13, 0.13, 0.24), PAL.iron, { pos: [0, -0.64, 0.5], rot: [Math.PI / 2, 0, 0] });
  b.socket('tool', 'armR', [0, -0.7, 0.5]);
  return b;
}

/** Oswin, the lamp-maker: thin, a bit hunched, long coat, brass goggles, a lit lantern in hand. */
function oswin(): FigureBuilder {
  const b = skeleton(0.9, 0.5, 0.25, 0.64);
  b.add('root', cyl(0.24, 0.32, 0.9, 7), PAL.slate, { pos: [0, 0.45, 0] });
  for (const x of [-0.09, 0.09]) b.add('root', box(0.12, 0.1, 0.24), PAL.leather, { pos: [x, 0.05, 0.04] });
  b.add('body', cyl(0.22, 0.25, 0.6, 7), PAL.slate, { pos: [0, 0.25, 0] });
  b.add('body', box(0.34, 0.5, 0.04), PAL.leather, { pos: [0, 0.2, 0.2] });
  b.add('body', box(0.07, 0.07, 0.04), PAL.brass, { pos: [0.08, 0.28, 0.23] });
  b.add('body', cyl(0.24, 0.22, 0.12, 7), PAL.cloth, { pos: [0, 0.52, 0] });
  b.add('head', sphere(0.14, 6, 5), PAL.skin, { pos: [0, 0.1, 0.02] });
  b.add('head', cyl(0.12, 0.15, 0.1, 7), PAL.cloth, { pos: [0, 0.22, -0.01] });
  b.add('head', box(0.06, 0.18, 0.05), PAL.bone, { pos: [0, -0.02, 0.13] });
  for (const x of [-0.06, 0.06]) {
    b.add('head', torus(0.04, 0.012, 3, 7), PAL.brass, { pos: [x, 0.13, 0.13] });
    b.add('head', sphere(0.03, 4, 3), PAL.emberLight, { pos: [x, 0.13, 0.13], glow: 1.2 });
  }
  b.add('head', box(0.26, 0.02, 0.02), PAL.leather, { pos: [0, 0.13, 0.05] });
  arms(b, PAL.slate, PAL.skin, 0.55, 0.11);
  // lantern hanging from the right hand
  b.add('armR', box(0.02, 0.16, 0.02), PAL.iron, { pos: [0, -0.66, 0.05] });
  b.add('armR', box(0.14, 0.16, 0.14), PAL.brass, { pos: [0, -0.8, 0.05] });
  b.add('armR', cone(0.1, 0.07, 4), PAL.brass, { pos: [0, -0.69, 0.05], rot: [0, Math.PI / 4, 0] });
  b.add('armR', sphere(0.055, 5, 3), PAL.flame, { pos: [0, -0.8, 0.05], glow: 3 });
  b.socket('tool', 'armR', [0, -0.8, 0.05]);
  return b;
}

/** The Chronicler: tall, hooded robe with a salt-white sash, a heavy book in the left arm, quill in the right hand. */
function chronistin(): FigureBuilder {
  const b = skeleton(0.95, 0.56, 0.26, 0.72);
  b.add('root', cone(0.4, 1.0, 7), PAL.robe, { pos: [0, 0.5, 0] });
  b.add('body', cyl(0.23, 0.29, 0.66, 7), PAL.robe, { pos: [0, 0.3, 0] });
  b.add('body', box(0.1, 1.2, 0.04), PAL.salt, { pos: [0.08, 0.05, 0.25], rot: [0.08, 0, -0.35] });
  b.add('body', box(0.12, 0.14, 0.05), PAL.brass, { pos: [-0.2, -0.04, 0.18] });
  b.add('head', sphere(0.13, 6, 5), PAL.skin, { pos: [0, 0.08, 0.03] });
  b.add('head', cone(0.22, 0.46, 7), PAL.robe, { pos: [0, 0.16, -0.05] });
  b.add('head', box(0.2, 0.26, 0.04), PAL.charcoal, { pos: [0, 0.07, 0.12], rot: [-0.1, 0, 0] });
  b.add('head', sphere(0.12, 6, 4), PAL.skin, { pos: [0, 0.07, 0.07], scale: [0.9, 1, 0.6] });
  arms(b, PAL.robe, PAL.skin, 0.6, 0.13);
  b.add('armL', box(0.34, 0.07, 0.26), PAL.blood, { pos: [0.08, -0.6, 0.16], rot: [0.5, 0, 0] });
  b.add('armL', box(0.3, 0.06, 0.22), PAL.linen, { pos: [0.08, -0.56, 0.18], rot: [0.5, 0, 0] });
  b.add('armR', box(0.015, 0.02, 0.24), PAL.salt, { pos: [0, -0.64, 0.1], rot: [0.5, 0, 0] });
  return b;
}

const BUILD: Record<NpcId, { make: () => FigureBuilder; height: number }> = {
  hedda: { make: hedda, height: 1.65 },
  brann: { make: brann, height: 1.9 },
  oswin: { make: oswin, height: 1.7 },
  chronistin: { make: chronistin, height: 1.9 },
};

export function buildNpc(id: NpcId): Rig {
  const d = BUILD[id];
  return d.make().build(makeFigureMaterial({ roughness: 0.82, metalness: 0.08 }), d.height);
}

// ---------------------------------------------------------------- workplaces

export interface PropLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface HubPropModel {
  geo: THREE.BufferGeometry;
  /** point lights in prop space */
  lights: PropLight[];
  /** glow sprites in prop space */
  flames: { x: number; y: number; z: number; s: number }[];
}

function stall(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(2.2, 0.1, 0.85), PAL.woodLight, { pos: [0, 0.9, 0] });
  b.add(R, box(2.1, 0.75, 0.06), PAL.wood, { pos: [0, 0.48, 0.38] });
  for (const x of [-1.05, 1.05]) {
    b.add(R, box(0.1, 2.3, 0.1), PAL.wood, { pos: [x, 1.15, -0.4] });
    b.add(R, box(0.1, 2.0, 0.1), PAL.wood, { pos: [x, 1.0, 0.4] });
  }
  // striped awning, sloping towards the customer
  for (let i = 0; i < 6; i++) {
    const x = -1.1 + 0.2 + i * 0.36;
    b.add(R, box(0.36, 0.04, 1.2), i % 2 ? PAL.linen : PAL.wine, { pos: [x, 2.15, 0.05], rot: [0.28, 0, 0] });
  }
  // wares: jars, potions, sacks
  for (let i = 0; i < 4; i++) b.add(R, cyl(0.07, 0.08, 0.2, 6), PAL.potion, { pos: [-0.8 + i * 0.16, 1.05, 0.05], glow: 0.9 });
  for (let i = 0; i < 3; i++) b.add(R, cyl(0.1, 0.12, 0.24, 6), PAL.stoneLight, { pos: [0.2 + i * 0.25, 1.07, -0.1] });
  b.add(R, dodeca(0.22), PAL.linen, { pos: [0.85, 1.1, 0.1], scale: [1, 0.8, 1] });
  b.add(R, dodeca(0.3), PAL.leather, { pos: [1.35, 0.26, -0.2], scale: [1, 0.85, 1] });
  // lamp hanging from the awning
  b.add(R, box(0.02, 0.3, 0.02), PAL.iron, { pos: [-0.2, 1.86, 0.25] });
  b.add(R, box(0.13, 0.16, 0.13), PAL.brass, { pos: [-0.2, 1.65, 0.25] });
  b.add(R, sphere(0.05, 5, 3), PAL.flame, { pos: [-0.2, 1.65, 0.25], glow: 3 });
  return {
    geo: b.buildStatic(),
    lights: [{ x: -0.2, y: 1.6, z: 0.5, color: 0xffb060, intensity: 9, distance: 6 }],
    flames: [{ x: -0.2, y: 1.65, z: 0.25, s: 0.5 }],
  };
}

function anvil(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, cyl(0.3, 0.34, 0.5, 7), PAL.wood, { pos: [0, 0.25, 0] });
  b.add(R, box(0.26, 0.12, 0.24), PAL.iron, { pos: [0, 0.56, 0] });
  b.add(R, box(0.18, 0.16, 0.16), PAL.iron, { pos: [0, 0.68, 0] });
  b.add(R, box(0.6, 0.12, 0.24), PAL.steel, { pos: [0.06, 0.8, 0] });
  b.add(R, cone(0.09, 0.3, 5), PAL.steel, { pos: [-0.38, 0.8, 0], rot: [0, 0, Math.PI / 2] });
  b.add(R, box(0.22, 0.04, 0.1), PAL.ember, { pos: [0.12, 0.88, 0], glow: 1.8 });
  return { geo: b.buildStatic(), lights: [], flames: [] };
}

function forge(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(1.5, 0.85, 1.1), PAL.stoneDark, { pos: [0, 0.42, 0] });
  b.add(R, box(1.3, 0.12, 0.9), PAL.stone, { pos: [0, 0.9, 0] });
  for (let i = 0; i < 9; i++) b.add(R, dodeca(0.11), i % 3 ? PAL.ember : PAL.emberLight, { pos: [-0.4 + (i % 3) * 0.4, 1.0, -0.25 + Math.floor(i / 3) * 0.25], glow: 1.4 });
  b.add(R, extrude([[-0.75, 0], [0.75, 0], [0.25, 0.9], [-0.25, 0.9]], 1.0), PAL.stoneDark, { pos: [0, 1.75, 0] });
  b.add(R, box(0.5, 1.4, 0.5), PAL.stone, { pos: [0, 3.2, 0] });
  b.add(R, box(0.5, 0.25, 0.6), PAL.leather, { pos: [0.95, 0.6, 0], rot: [0, 0, -0.3] });
  b.add(R, box(0.06, 0.5, 0.06), PAL.wood, { pos: [1.25, 0.75, 0], rot: [0, 0, -0.9] });
  return {
    geo: mergeGeometries([b.buildStatic(), placed(barrelGeometry(), -1.05, 0, 0.35, 0.4, 0.8)], false),
    lights: [{ x: 0, y: 1.6, z: 0.6, color: 0xff7020, intensity: 16, distance: 7 }],
    flames: [
      { x: -0.2, y: 1.05, z: 0, s: 0.8 },
      { x: 0.25, y: 1.05, z: 0.1, s: 0.7 },
    ],
  };
}

function rack(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  for (const x of [-0.8, 0.8]) b.add(R, box(0.1, 2.1, 0.1), PAL.wood, { pos: [x, 1.05, 0] });
  b.add(R, box(1.8, 0.1, 0.12), PAL.woodLight, { pos: [0, 2.05, 0] });
  b.add(R, box(1.6, 0.08, 0.5), PAL.wood, { pos: [0, 0.8, 0.1] });
  const flames: HubPropModel['flames'] = [];
  for (let i = 0; i < 4; i++) {
    const x = -0.6 + i * 0.4;
    const y = 1.55 - (i % 2) * 0.12;
    b.add(R, box(0.02, 2.0 - y - 0.06, 0.02), PAL.iron, { pos: [x, (2.0 + y) / 2 + 0.03, 0] });
    b.add(R, box(0.15, 0.18, 0.15), i === 2 ? PAL.iron : PAL.brass, { pos: [x, y - 0.08, 0] });
    b.add(R, cone(0.11, 0.08, 4), PAL.brass, { pos: [x, y + 0.05, 0], rot: [0, Math.PI / 4, 0] });
    if (i !== 2) {
      b.add(R, sphere(0.05, 5, 3), PAL.flame, { pos: [x, y - 0.08, 0], glow: 3 });
      flames.push({ x, y: y - 0.08, z: 0, s: 0.42 });
    }
  }
  // unfinished lanterns and tools on the bench
  b.add(R, box(0.14, 0.12, 0.14), PAL.brass, { pos: [-0.4, 0.9, 0.15] });
  b.add(R, box(0.2, 0.04, 0.06), PAL.steel, { pos: [0.3, 0.86, 0.2], rot: [0, 0.5, 0] });
  return { geo: b.buildStatic(), lights: [{ x: 0, y: 1.6, z: 0.5, color: 0xffc070, intensity: 10, distance: 6 }], flames };
}

function lectern(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(0.5, 0.1, 0.4), PAL.wood, { pos: [0, 0.05, 0] });
  b.add(R, box(0.14, 1.0, 0.14), PAL.wood, { pos: [0, 0.55, 0] });
  b.add(R, box(0.6, 0.06, 0.45), PAL.woodLight, { pos: [0, 1.1, 0], rot: [0.35, 0, 0] });
  b.add(R, box(0.52, 0.04, 0.36), PAL.linen, { pos: [0, 1.15, 0.0], rot: [0.35, 0, 0] });
  b.add(R, box(0.02, 0.05, 0.36), PAL.blood, { pos: [0, 1.16, 0.0], rot: [0.35, 0, 0] });
  b.add(R, cyl(0.035, 0.04, 0.2, 6), PAL.wax, { pos: [0.34, 1.12, -0.12] });
  b.add(R, cone(0.022, 0.07, 4), PAL.flame, { pos: [0.34, 1.26, -0.12], glow: 3 });
  return {
    geo: b.buildStatic(),
    lights: [{ x: 0.3, y: 1.5, z: 0.2, color: 0xffc080, intensity: 6, distance: 5 }],
    flames: [{ x: 0.34, y: 1.27, z: -0.12, s: 0.35 }],
  };
}

function stones(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  const st: [number, number, number, number][] = [
    [-0.55, 1.2, 0.1, 0.12],
    [0.05, 1.55, -0.05, -0.05],
    [0.6, 1.0, 0.05, 0.18],
  ];
  const flames: HubPropModel['flames'] = [];
  for (const [x, h, z, tilt] of st) {
    b.add(R, box(0.45, h, 0.22), PAL.stoneLight, { pos: [x, h / 2, z], rot: [0, 0, tilt] });
    b.add(R, box(0.3, 0.05, 0.02), PAL.salt, { pos: [x, h * 0.7, z + 0.12], rot: [0, 0, tilt] });
    b.add(R, box(0.22, 0.04, 0.02), PAL.salt, { pos: [x, h * 0.55, z + 0.12], rot: [0, 0, tilt] });
    b.add(R, cyl(0.03, 0.035, 0.12, 6), PAL.wax, { pos: [x + 0.1, 0.06, z + 0.3] });
    b.add(R, cone(0.02, 0.06, 4), PAL.flame, { pos: [x + 0.1, 0.15, z + 0.3], glow: 3 });
    flames.push({ x: x + 0.1, y: 0.16, z: z + 0.3, s: 0.28 });
  }
  return { geo: b.buildStatic(), lights: [], flames };
}

function crates(): HubPropModel {
  const parts = [
    placed(crateGeometry(), 0, 0, 0, 0.1, 1),
    placed(crateGeometry(), 0.62, 0, 0.1, -0.15, 1),
    placed(crateGeometry(), 0.3, 0.55, 0.05, 0.4, 0.8),
    placed(barrelGeometry(), -0.6, 0, -0.1, 0, 1),
  ];
  return { geo: mergeGeometries(parts, false), lights: [], flames: [] };
}

function lamp(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(0.3, 0.2, 0.3), PAL.stoneDark, { pos: [0, 0.1, 0] });
  b.add(R, box(0.13, 2.6, 0.13), PAL.wood, { pos: [0, 1.4, 0] });
  b.add(R, box(0.08, 0.08, 0.6), PAL.wood, { pos: [0, 2.6, 0.26] });
  b.add(R, box(0.02, 0.22, 0.02), PAL.iron, { pos: [0, 2.46, 0.5] });
  b.add(R, box(0.16, 0.2, 0.16), PAL.brass, { pos: [0, 2.26, 0.5] });
  b.add(R, cone(0.12, 0.09, 4), PAL.brass, { pos: [0, 2.4, 0.5], rot: [0, Math.PI / 4, 0] });
  b.add(R, sphere(0.055, 5, 3), PAL.flame, { pos: [0, 2.26, 0.5], glow: 3 });
  return {
    geo: b.buildStatic(),
    lights: [{ x: 0, y: 2.2, z: 0.7, color: 0xffb060, intensity: 6, distance: 6.5 }],
    flames: [{ x: 0, y: 2.26, z: 0.5, s: 0.5 }],
  };
}

function woodpile(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++) {
      const x = -0.45 + row * 0.15 + i * 0.3;
      b.add(R, cyl(0.13, 0.13, 0.9, 6), i % 2 ? PAL.woodLight : PAL.wood, { pos: [x, 0.13 + row * 0.24, 0], rot: [Math.PI / 2, 0, 0] });
    }
  b.add(R, box(0.06, 0.6, 0.06), PAL.wood, { pos: [0.7, 0.3, 0.2], rot: [0, 0, 0.3] });
  b.add(R, box(0.18, 0.1, 0.04), PAL.iron, { pos: [0.78, 0.6, 0.2], rot: [0, 0, 0.3] });
  return { geo: b.buildStatic(), lights: [], flames: [] };
}

function well(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add(R, box(0.5, 0.7, 0.26), i % 2 ? PAL.stone : PAL.stoneLight, { pos: [Math.sin(a) * 0.72, 0.35, Math.cos(a) * 0.72], rot: [0, a, 0] });
  }
  b.add(R, cyl(0.62, 0.62, 0.05, 8), 0x0a0908, { pos: [0, 0.6, 0] });
  for (const x of [-0.85, 0.85]) b.add(R, box(0.12, 1.9, 0.12), PAL.wood, { pos: [x, 0.95, 0] });
  b.add(R, cyl(0.1, 0.1, 1.8, 6), PAL.woodLight, { pos: [0, 1.65, 0], rot: [0, 0, Math.PI / 2] });
  b.add(R, extrude([[-1.1, 0], [1.1, 0], [0, 0.7]], 1.3), PAL.wood, { pos: [0, 1.85, 0] });
  b.add(R, box(0.02, 0.8, 0.02), 0x8a7a5a, { pos: [0.1, 1.2, 0] });
  b.add(R, cyl(0.13, 0.11, 0.22, 6), PAL.wood, { pos: [0.1, 0.8, 0] });
  return { geo: b.buildStatic(), lights: [], flames: [] };
}

function cart(): HubPropModel {
  const b = new FigureBuilder();
  const R = 'root';
  b.add(R, box(1.2, 0.1, 2.0), PAL.wood, { pos: [0, 0.62, 0] });
  for (const x of [-0.58, 0.58]) b.add(R, box(0.06, 0.35, 2.0), PAL.woodLight, { pos: [x, 0.83, 0] });
  for (const x of [-0.68, 0.68]) b.add(R, cyl(0.42, 0.42, 0.08, 8), PAL.wood, { pos: [x, 0.42, -0.25], rot: [0, 0, Math.PI / 2] });
  for (const x of [-0.25, 0.25]) b.add(R, box(0.07, 0.07, 1.3), PAL.wood, { pos: [x, 0.5, 1.5], rot: [0.25, 0, 0] });
  for (let i = 0; i < 4; i++) b.add(R, dodeca(0.26), i % 2 ? PAL.linen : PAL.salt, { pos: [-0.25 + (i % 2) * 0.5, 0.88, -0.55 + Math.floor(i / 2) * 0.6], scale: [1, 0.75, 1.1] });
  b.add(R, octa(0.18), PAL.salt, { pos: [0.1, 1.05, 0.5], glow: 0.15 });
  return { geo: b.buildStatic(), lights: [], flames: [] };
}

const PROPS: Record<HubPropKind, () => HubPropModel> = { stall, anvil, forge, rack, lectern, stones, crates, lamp, woodpile, well, cart };

export function hubProp(kind: HubPropKind): HubPropModel {
  return PROPS[kind]();
}
