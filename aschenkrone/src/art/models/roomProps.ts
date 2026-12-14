import type * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FigureBuilder, box, cone, cyl, dodeca, ico, octa, placed, sphere, torus } from '../kit';
import { PAL } from '../palette';
import { seededRandom } from '../noise';
import { cached, crateGeometry, barrelGeometry } from './props';

// Furnishings of the room themes (V3). Static geometries, merged into the level mesh.
// Wall pieces: origin in front of the wall, local +z points into the room.

export interface FlameSpot {
  x: number;
  y: number;
  z: number;
  s: number;
}

/** Two or three crates stacked in a corner, sometimes with a barrel. */
export function stackGeometry(v: number): THREE.BufferGeometry {
  return cached('stack' + v, () => {
    // prebuilt pieces keep their vertex colours, so they are placed and merged rather than rebuilt
    const parts = [placed(crateGeometry(), 0, 0, 0, 0, 1), placed(crateGeometry(), 0.05, 0.55, 0.02, 0.35, 1)];
    if (v >= 1) parts.push(placed(crateGeometry(), 0.66, 0, 0.1, -0.2, 1));
    if (v === 2) parts.push(placed(barrelGeometry(), -0.55, 0, 0.35, 0, 1));
    const g = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    return g;
  });
}

const ALTAR_CANDLES: [number, number, number][] = [
  [-0.5, 0.18, 0.05],
  [-0.32, 0.26, 0.12],
  [0.3, 0.22, 0.08],
  [0.5, 0.14, 0.14],
  [0.02, 0.3, 0.0],
];

/** Stone altar with a cloth, candles and a broken sun disc on the wall behind. */
export function altarGeometry(): THREE.BufferGeometry {
  return cached('altar', () => {
    const b = new FigureBuilder();
    b.add('root', box(1.4, 0.82, 0.6), PAL.stone, { pos: [0, 0.41, 0] });
    b.add('root', box(1.5, 0.08, 0.68), PAL.stoneLight, { pos: [0, 0.86, 0] });
    b.add('root', box(0.46, 0.02, 0.7), PAL.wine, { pos: [0, 0.91, 0] });
    b.add('root', box(0.46, 0.5, 0.02), PAL.wine, { pos: [0, 0.66, 0.36] });
    for (const [x, h, z] of ALTAR_CANDLES) {
      b.add('root', cyl(0.035, 0.04, h, 6), PAL.wax, { pos: [x, 0.9 + h / 2, z] });
      b.add('root', cone(0.022, 0.07, 4), PAL.flame, { pos: [x, 0.94 + h, z], glow: 3 });
    }
    // broken sun disc: ring with half of its rays
    b.add('root', torus(0.42, 0.05, 3, 10, Math.PI * 1.35), PAL.brass, { pos: [0, 2.0, -0.2], rot: [0, 0, 0.4] });
    for (let i = 0; i < 6; i++) {
      const a = 0.4 + (i / 6) * Math.PI * 1.35;
      b.add('root', box(0.05, 0.32, 0.04), PAL.brass, { pos: [Math.cos(a) * 0.62, 2.0 + Math.sin(a) * 0.62, -0.2], rot: [0, 0, a - Math.PI / 2] });
    }
    return b.buildStatic();
  });
}

export function altarFlames(): FlameSpot[] {
  return ALTAR_CANDLES.map(([x, h, z]) => ({ x, y: 0.98 + h, z, s: 0.35 }));
}

/** Abandoned fire pit: ring of stones, charred logs, a few embers. */
export function firepitGeometry(): THREE.BufferGeometry {
  return cached('firepit', () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(610);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.add('root', dodeca(0.12 + rnd() * 0.04), i % 2 ? PAL.stoneLight : PAL.stone, { pos: [Math.sin(a) * 0.5, 0.07, Math.cos(a) * 0.5], scale: [1, 0.7, 1] });
    }
    for (let i = 0; i < 3; i++) b.add('root', cyl(0.06, 0.07, 0.75, 5), PAL.charcoal, { pos: [0, 0.1, 0], rot: [Math.PI / 2, (i / 3) * Math.PI, 0.25] });
    for (let i = 0; i < 5; i++) b.add('root', dodeca(0.05), PAL.ember, { pos: [(rnd() - 0.5) * 0.4, 0.06, (rnd() - 0.5) * 0.4], glow: 0.9 });
    return b.buildStatic();
  });
}

/** Bedroll: blanket, rolled end and a small pack. */
export function bedrollGeometry(v: number): THREE.BufferGeometry {
  return cached('bedroll' + v, () => {
    const b = new FigureBuilder();
    const c = v ? PAL.wine : PAL.cloth;
    b.add('root', box(0.72, 0.04, 1.5), c, { pos: [0, 0.02, 0] });
    b.add('root', cyl(0.13, 0.13, 0.7, 6), PAL.linen, { pos: [0, 0.13, -0.66], rot: [0, 0, Math.PI / 2] });
    b.add('root', box(0.32, 0.26, 0.22), PAL.leather, { pos: [0.5, 0.13, -0.55], rot: [0, 0.4, 0] });
    return b.buildStatic();
  });
}

/** Lantern hanging from an iron bracket on the wall. */
export function lampGeometry(): THREE.BufferGeometry {
  return cached('lamp', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.06, 0.06, 0.4), PAL.iron, { pos: [0, 2.1, 0.17] });
    b.add('root', box(0.05, 0.3, 0.05), PAL.iron, { pos: [0, 1.95, 0.02], rot: [0.6, 0, 0] });
    b.add('root', box(0.02, 0.14, 0.02), PAL.iron, { pos: [0, 2.02, 0.34] });
    b.add('root', cyl(0.1, 0.12, 0.05, 6), PAL.brass, { pos: [0, 1.93, 0.34] });
    b.add('root', cyl(0.11, 0.11, 0.05, 6), PAL.brass, { pos: [0, 1.66, 0.34] });
    for (const [x, z] of [
      [-0.08, -0.08],
      [0.08, -0.08],
      [-0.08, 0.08],
      [0.08, 0.08],
    ])
      b.add('root', box(0.015, 0.25, 0.015), PAL.brass, { pos: [x, 1.8, 0.34 + z] });
    b.add('root', sphere(0.06, 5, 4), PAL.flame, { pos: [0, 1.79, 0.34], glow: 3 });
    return b.buildStatic();
  });
}

export const LAMP_FLAME: FlameSpot = { x: 0, y: 1.79, z: 0.34, s: 0.6 };

/** Mine cart on the rails (rails run along local z); v = 1: loaded with ore. */
export function cartGeometry(v: number): THREE.BufferGeometry {
  return cached('cart' + v, () => {
    const b = new FigureBuilder();
    b.add('root', box(0.78, 0.5, 1.1), PAL.rust, { pos: [0, 0.55, 0] });
    b.add('root', box(0.84, 0.06, 1.16), PAL.iron, { pos: [0, 0.8, 0] });
    b.add('root', box(0.7, 0.08, 1.2), PAL.iron, { pos: [0, 0.27, 0] });
    for (const x of [-0.3, 0.3]) for (const z of [-0.38, 0.38]) b.add('root', cyl(0.15, 0.15, 0.07, 7), PAL.iron, { pos: [x, 0.17, z], rot: [0, 0, Math.PI / 2] });
    if (v) {
      const rnd = seededRandom(640);
      for (let i = 0; i < 7; i++)
        b.add('root', ico(0.13 + rnd() * 0.06), i % 3 === 0 ? PAL.salt : PAL.stone, { pos: [(rnd() - 0.5) * 0.5, 0.84, (rnd() - 0.5) * 0.8], scale: [1, 0.75, 1] });
      b.add('root', dodeca(0.07), PAL.ember, { pos: [0.12, 0.9, 0.1], glow: 0.7 });
    }
    return b.buildStatic();
  });
}

/** Heap of broken ore with glut in it. */
export function oreGeometry(v: number): THREE.BufferGeometry {
  return cached('ore' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(660 + v);
    for (let i = 0; i < 7; i++)
      b.add('root', ico(0.1 + rnd() * 0.12), rnd() < 0.3 ? PAL.salt : rnd() < 0.5 ? PAL.stoneLight : PAL.stone, {
        pos: [(rnd() - 0.5) * 0.6, 0.06 + rnd() * 0.1, (rnd() - 0.5) * 0.6],
        scale: [1, 0.7, 1],
      });
    for (let i = 0; i < 2; i++) b.add('root', dodeca(0.05), PAL.emberLight, { pos: [(rnd() - 0.5) * 0.4, 0.16, (rnd() - 0.5) * 0.4], glow: 0.6 });
    return b.buildStatic();
  });
}

/** Pile of skulls. */
export function skullsGeometry(v: number): THREE.BufferGeometry {
  return cached('skulls' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(680 + v);
    const pts: [number, number, number][] = [
      [-0.18, 0.1, 0],
      [0.06, 0.1, -0.12],
      [0.2, 0.1, 0.12],
      [-0.05, 0.1, 0.18],
      [-0.02, 0.27, 0.02],
      [0.14, 0.26, -0.02],
    ];
    for (const [x, y, z] of pts.slice(0, 4 + v)) {
      const r = rnd() * 6.28;
      b.add('root', sphere(0.1, 6, 4), PAL.bone, { pos: [x, y, z], scale: [1, 0.92, 1.15], rot: [0, r, 0] });
      b.add('root', box(0.035, 0.03, 0.02), PAL.charcoal, { pos: [x + Math.sin(r) * 0.105 - Math.cos(r) * 0.035, y + 0.01, z + Math.cos(r) * 0.105 + Math.sin(r) * 0.035], rot: [0, r, 0] });
      b.add('root', box(0.035, 0.03, 0.02), PAL.charcoal, { pos: [x + Math.sin(r) * 0.105 + Math.cos(r) * 0.035, y + 0.01, z + Math.cos(r) * 0.105 - Math.sin(r) * 0.035], rot: [0, r, 0] });
    }
    b.add('root', cyl(0.02, 0.025, 0.5, 4), PAL.bone, { pos: [0.1, 0.03, 0.3], rot: [Math.PI / 2, 0.8, 0] });
    return b.buildStatic();
  });
}

/** Tall salt crystal formation for grottoes. */
export function crystalBigGeometry(v: number): THREE.BufferGeometry {
  return cached('crystalBig' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(700 + v);
    const n = 5 + v * 2;
    for (let i = 0; i < n; i++) {
      const h = 0.7 + rnd() * 1.1;
      const a = rnd() * Math.PI * 2;
      const r = rnd() * 0.35;
      b.add('root', octa(0.16 + rnd() * 0.08), rnd() < 0.35 ? PAL.wax : PAL.salt, {
        pos: [Math.sin(a) * r, h * 0.45, Math.cos(a) * r],
        scale: [1, h * 3.6, 1],
        rot: [(rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6],
        glow: 0.16,
      });
    }
    for (let i = 0; i < 3; i++) b.add('root', dodeca(0.22), PAL.stoneDark, { pos: [(rnd() - 0.5) * 0.5, 0.06, (rnd() - 0.5) * 0.5], scale: [1.2, 0.5, 1.2] });
    return b.buildStatic();
  });
}

export function boulderGeometry(v: number): THREE.BufferGeometry {
  return cached('boulder' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(720 + v);
    b.add('root', dodeca(0.5 + v * 0.12), PAL.stoneLight, { pos: [0, 0.32, 0], scale: [1.1, 0.75, 0.95], rot: [rnd(), rnd() * 3, rnd()] });
    b.add('root', dodeca(0.28), PAL.stone, { pos: [0.45, 0.16, 0.25], scale: [1, 0.7, 1], rot: [rnd(), rnd() * 3, rnd()] });
    for (let i = 0; i < 3; i++) b.add('root', ico(0.08 + rnd() * 0.06), PAL.stone, { pos: [(rnd() - 0.5) * 1.1, 0.04, (rnd() - 0.2) * 0.9], scale: [1, 0.7, 1] });
    return b.buildStatic();
  });
}

/** Support beam that came down, lying in the room. */
export function beamFallenGeometry(): THREE.BufferGeometry {
  return cached('beamFallen', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.24, 0.22, 2.4), PAL.wood, { pos: [0, 0.12, 0], rot: [0.08, 0, 0] });
    b.add('root', box(0.22, 0.22, 1.1), PAL.woodLight, { pos: [0.45, 0.11, 1.0], rot: [0, 0.7, 0.1] });
    b.add('root', box(0.08, 0.4, 0.08), PAL.iron, { pos: [0.02, 0.3, -0.7], rot: [0.3, 0, 0.5] });
    const rnd = seededRandom(740);
    for (let i = 0; i < 5; i++) b.add('root', ico(0.08 + rnd() * 0.08), rnd() < 0.5 ? PAL.stoneLight : PAL.stone, { pos: [(rnd() - 0.5) * 0.9, 0.04, (rnd() - 0.5) * 2.2], scale: [1, 0.7, 1] });
    return b.buildStatic();
  });
}

/** Chalk signs of the miners: 0 arrow down, 1 tally, 2 sun circle, 3 cross. */
export function chalkGeometry(v: number): THREE.BufferGeometry {
  return cached('chalk' + v, () => {
    const b = new FigureBuilder();
    const line = (x: number, y: number, len: number, a: number, w = 0.035) => b.add('root', box(w, len, 0.01), PAL.salt, { pos: [x, y, 0.006], rot: [0, 0, a] });
    if (v === 0) {
      line(0, 1.45, 0.5, 0);
      line(-0.09, 1.25, 0.22, 0.75);
      line(0.09, 1.25, 0.22, -0.75);
    } else if (v === 1) {
      for (let i = 0; i < 4; i++) line(-0.15 + i * 0.1, 1.45, 0.32, 0.05);
      line(0, 1.45, 0.5, 1.15);
    } else if (v === 2) {
      b.add('root', torus(0.16, 0.017, 3, 10), PAL.salt, { pos: [0, 1.6, 0.006] });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        line(Math.cos(a) * 0.28, 1.6 + Math.sin(a) * 0.28, 0.12, a - Math.PI / 2, 0.03);
      }
    } else {
      line(0, 1.4, 0.45, 0.78);
      line(0, 1.4, 0.45, -0.78);
    }
    return b.buildStatic();
  });
}

/** Glowing glut vein in the rock face (deep level). */
export function veinGeometry(v: number): THREE.BufferGeometry {
  return cached('vein' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(760 + v);
    let x = (rnd() - 0.5) * 0.4;
    let y = 0.2 + rnd() * 0.3;
    for (let i = 0; i < 6; i++) {
      const len = 0.22 + rnd() * 0.25;
      const a = (rnd() - 0.5) * 1.6;
      const nx = x - Math.sin(a) * len;
      const ny = y + Math.cos(a) * len;
      // v ≥ 10: the core's veins, deeper red and dimmer against the black glass
      const core = v >= 10;
      b.add('root', box(0.04, len, 0.012), i % 2 ? (core ? PAL.emberDeep : PAL.ember) : core ? PAL.magma : PAL.emberLight, { pos: [(x + nx) / 2, (y + ny) / 2, 0.006], rot: [0, 0, a], glow: core ? 1.0 : 1.4 });
      x = nx;
      y = ny;
    }
    return b.buildStatic();
  });
}

/** Plinth around the foot of a stone pillar (the shaft itself is drawn like a wall). */
export function pillarFootGeometry(): THREE.BufferGeometry {
  return cached('pillarFoot', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.9, 0.2, 0.9), PAL.stone, { pos: [0, 0.1, 0] });
    b.add('root', box(0.76, 0.1, 0.76), PAL.stoneLight, { pos: [0, 0.25, 0] });
    return b.buildStatic();
  });
}
