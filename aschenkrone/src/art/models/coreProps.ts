import type * as THREE from 'three';
import { FigureBuilder, box, cone, cyl, dodeca, octa, sphere } from '../kit';
import { PAL } from '../palette';
import { seededRandom } from '../noise';
import { cached } from './props';

// Furnishings of the core (act 3): black glass, cooled slag, ash, the glut still glowing in places, and
// what is left of the people who came down here before. Static geometries, merged into the level mesh.
// Wall pieces: origin in front of the wall, local +z points into the room.

const O = PAL.obsidian;
const OS = PAL.obsidianSheen;
const S = PAL.slag;
const SL = PAL.slagLight;
const A = PAL.ash;
const AL = PAL.ashLight;

/** A cluster of black glass blades leaning out of the floor (3–5, by v). */
export function obsidianGeometry(v: number): THREE.BufferGeometry {
  return cached('obsidian' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(800 + v);
    const n = 3 + v;
    for (let i = 0; i < n; i++) {
      const h = i === 0 ? 1.0 + rnd() * 0.4 : 0.4 + rnd() * 0.6;
      const r = 0.06 + h * 0.11;
      const a = rnd() * Math.PI * 2;
      const d = i === 0 ? 0 : 0.14 + rnd() * 0.16;
      const lean = i === 0 ? rnd() * 0.15 : 0.2 + rnd() * 0.35;
      b.add('root', cone(r, h, 4), i % 2 ? OS : O, {
        pos: [Math.cos(a) * d, h * 0.42, Math.sin(a) * d],
        rot: [Math.sin(a) * lean, rnd() * Math.PI, -Math.cos(a) * lean],
      });
    }
    for (let i = 0; i < 4; i++)
      b.add('root', box(0.05 + rnd() * 0.07, 0.02, 0.04 + rnd() * 0.06), OS, { pos: [(rnd() - 0.5) * 0.8, 0.01, (rnd() - 0.5) * 0.8], rot: [0, rnd() * Math.PI, 0] });
    // the glass grew out of glut that still smoulders at its foot: it keeps the black blades apart from the wall
    b.add('root', sphere(0.42, 8, 3), PAL.emberDeep, { pos: [0, 0.004, 0], scale: [1, 0.02, 0.85], glow: 0.42 });
    return b.buildStatic();
  });
}

/** Hexagonal columns of cooled basalt standing close together (4–6, by v), at most 1.3 m high. */
export function basaltGeometry(v: number): THREE.BufferGeometry {
  return cached('basalt' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(820 + v);
    const spots: [number, number][] = [
      [0, 0],
      [0.33, 0],
      [-0.165, 0.29],
      [0.165, 0.29],
      [-0.33, 0],
      [-0.165, -0.29],
      [0.165, -0.29],
    ];
    const n = 4 + v;
    for (let i = 0; i < n; i++) {
      const [x, z] = spots[i];
      const h = Math.min(1.3, (i < 2 ? 0.9 : 0.25) + rnd() * 0.5);
      b.add('root', cyl(0.165, 0.175, h, 6), S, { pos: [x, h / 2, z] });
      b.add('root', cyl(0.15, 0.165, 0.04, 6), SL, { pos: [x, h + 0.02, z] });
    }
    return b.buildStatic();
  });
}

/** Glut that never cooled: a glowing pool in a rim of slag crust. v 0 small, 1 large with floating crust, 2 long. */
export function emberPoolGeometry(v: number): THREE.BufferGeometry {
  return cached('emberPool' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(840 + v);
    const rx = v === 0 ? 0.36 : v === 1 ? 0.6 : 0.85;
    const rz = v === 2 ? 0.38 : rx * 0.85;
    b.add('root', sphere(1, 10, 3), PAL.magma, { pos: [0, 0.005, 0], scale: [rx, 0.03, rz], glow: 0.6 });
    b.add('root', sphere(1, 8, 3), PAL.emberLight, { pos: [0, 0.012, 0], scale: [rx * 0.45, 0.03, rz * 0.45], glow: 0.6 });
    // the crust rim
    const lumps = 8 + v * 3;
    for (let i = 0; i < lumps; i++) {
      const a = (i / lumps) * Math.PI * 2 + rnd() * 0.3;
      const r = 0.08 + rnd() * 0.08;
      b.add('root', dodeca(r), i % 3 ? S : SL, { pos: [Math.cos(a) * (rx + 0.02), 0.01, Math.sin(a) * (rz + 0.02)], scale: [1.4, 0.5, 1.1], rot: [0, a, 0] });
    }
    if (v >= 1)
      for (let i = 0; i < 2; i++)
        b.add('root', dodeca(0.1 + rnd() * 0.06), S, { pos: [(rnd() - 0.5) * rx, 0.02, (rnd() - 0.5) * rz], scale: [1.3, 0.3, 1] });
    return b.buildStatic();
  });
}

/** Lumps of slag; v 2 a boulder split open, the glut showing in the crack. */
export function slagRockGeometry(v: number): THREE.BufferGeometry {
  return cached('slagRock' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(860 + v);
    if (v === 2) {
      for (const s of [-1, 1])
        b.add('root', dodeca(0.42), s < 0 ? S : SL, { pos: [s * 0.2, 0.26, 0], scale: [0.55, 0.75, 1], rot: [0, 0, s * 0.18] });
      b.add('root', box(0.05, 0.42, 0.55), PAL.magma, { pos: [0, 0.22, 0], glow: 0.9 });
      b.add('root', sphere(0.6, 8, 3), PAL.emberDeep, { pos: [0, 0.004, 0], scale: [0.5, 0.02, 0.9], glow: 0.7 });
    } else {
      const n = 1 + v * 2;
      for (let i = 0; i < n; i++) {
        const r = i === 0 ? 0.3 : 0.12 + rnd() * 0.12;
        const a = rnd() * Math.PI * 2;
        const d = i === 0 ? 0 : 0.3 + rnd() * 0.15;
        b.add('root', dodeca(r), i % 2 ? SL : S, { pos: [Math.cos(a) * d, r * 0.45, Math.sin(a) * d], scale: [1, 0.7, 0.9], rot: [rnd(), rnd() * 3, rnd()] });
      }
    }
    return b.buildStatic();
  });
}

/** Drifts of grey ash (2–4 mounds, by v). */
export function ashHeapGeometry(v: number): THREE.BufferGeometry {
  return cached('ashHeap' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(880 + v);
    const n = 2 + v;
    for (let i = 0; i < n; i++) {
      const r = (i === 0 ? 0.4 : 0.2) + rnd() * 0.2;
      b.add('root', sphere(r, 10, 5), i % 2 ? AL : A, { pos: [(rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7], scale: [1, 0.16 + rnd() * 0.1, 0.8 + rnd() * 0.4] });
    }
    return b.buildStatic();
  });
}

/**
 * Someone who was standing here when the sun fell, now a shape of ash facing local +z.
 * v 0 kneeling with the arms up before the face, 1 standing and reaching upwards, 2 crumbled to the hips.
 */
export function ashFigureGeometry(v: number): THREE.BufferGeometry {
  return cached('ashFigure' + v, () => {
    const b = new FigureBuilder();
    b.add('root', sphere(0.5, 8, 3), A, { pos: [0, 0, 0], scale: [1, 0.16, 0.9] });
    if (v === 0) {
      b.add('root', box(0.36, 0.16, 0.5), A, { pos: [0, 0.08, -0.05] });
      b.add('root', box(0.34, 0.3, 0.2), A, { pos: [0, 0.3, -0.15] });
      b.add('root', cyl(0.15, 0.19, 0.55, 7), AL, { pos: [0, 0.68, -0.08], rot: [0.25, 0, 0] });
      b.add('root', sphere(0.12, 6, 4), AL, { pos: [0, 1.06, 0.06] });
      for (const s of [-1, 1]) {
        b.add('root', cyl(0.05, 0.06, 0.38, 5), A, { pos: [s * 0.16, 0.95, 0.1], rot: [-1.0, 0, s * -0.3] });
        b.add('root', cyl(0.04, 0.05, 0.3, 5), AL, { pos: [s * 0.08, 1.12, 0.24], rot: [-0.3, 0, s * 0.5] });
      }
    } else if (v === 1) {
      for (const s of [-1, 1]) b.add('root', cyl(0.07, 0.06, 0.8, 5), A, { pos: [s * 0.09, 0.4, 0] });
      b.add('root', cyl(0.16, 0.24, 0.6, 7), A, { pos: [0, 0.55, 0] });
      b.add('root', cyl(0.17, 0.15, 0.55, 7), AL, { pos: [0, 1.1, 0] });
      b.add('root', sphere(0.12, 6, 4), AL, { pos: [0, 1.5, 0.03], rot: [-0.4, 0, 0] });
      b.add('root', cyl(0.05, 0.04, 0.6, 5), AL, { pos: [0.17, 1.6, 0.06], rot: [0.15, 0, -0.25] });
      b.add('root', cyl(0.05, 0.045, 0.55, 5), A, { pos: [-0.21, 1.06, 0.02], rot: [0, 0, 0.15] });
    } else {
      for (const s of [-1, 1]) b.add('root', cyl(0.075, 0.065, 0.55, 5), A, { pos: [s * 0.09, 0.27, 0] });
      b.add('root', cyl(0.2, 0.24, 0.3, 7), AL, { pos: [0, 0.6, 0], rot: [0.1, 0, 0.12] });
      b.add('root', sphere(0.11, 6, 4), AL, { pos: [0.3, 0.08, 0.25] });
      b.add('root', sphere(0.35, 7, 3), AL, { pos: [0.1, 0, 0.2], scale: [1, 0.35, 1] });
    }
    return b.buildStatic();
  });
}

/** An old lantern bearer's lantern: brass frame, the glass black and cracked. Lying on its side if `down`. */
function deadLantern(b: FigureBuilder, x: number, y: number, z: number, down: boolean): void {
  const rot: [number, number, number] = down ? [0, 0.6, Math.PI / 2] : [0, 0, 0];
  b.add('root', cyl(0.07, 0.08, 0.2, 6), PAL.charcoal, { pos: [x, y, z], rot });
  b.add('root', cyl(0.09, 0.09, 0.03, 6), PAL.brass, { pos: down ? [x + 0.11, y, z - 0.07] : [x, y + 0.11, z], rot });
  b.add('root', cyl(0.095, 0.095, 0.03, 6), PAL.brass, { pos: down ? [x - 0.11, y, z + 0.07] : [x, y - 0.11, z], rot });
}

/**
 * One who came down here before the hero, with a lantern of his own. v 0 lying on his back (head at +z),
 * 1 sitting against the wall behind him (−z), 2 kneeling on his sword with the head bowed.
 */
export function fallenBearerGeometry(v: number): THREE.BufferGeometry {
  return cached('fallenBearer' + v, () => {
    const b = new FigureBuilder();
    const I = PAL.iron;
    const ST = PAL.steel;
    if (v === 0) {
      b.add('root', box(0.75, 0.02, 1.5), PAL.cloth, { pos: [0, 0.01, 0], rot: [0, 0.08, 0] });
      b.add('root', box(0.42, 0.2, 0.55), I, { pos: [0, 0.13, 0.15] });
      b.add('root', box(0.36, 0.12, 0.22), PAL.leather, { pos: [0, 0.1, -0.2] });
      for (const s of [-1, 1]) {
        b.add('root', cyl(0.075, 0.07, 0.72, 6), PAL.leather, { pos: [s * 0.11, 0.08, -0.62], rot: [Math.PI / 2, 0, 0] });
        b.add('root', sphere(0.1, 6, 4), ST, { pos: [s * 0.25, 0.2, 0.36] });
        b.add('root', cyl(0.055, 0.05, 0.55, 5), I, { pos: [s * 0.3, 0.08, 0.05], rot: [Math.PI / 2, 0, s * 0.1] });
      }
      b.add('root', sphere(0.14, 7, 5), ST, { pos: [0, 0.14, 0.58] });
      b.add('root', box(0.16, 0.03, 0.06), PAL.charcoal, { pos: [0, 0.24, 0.62] });
      b.add('root', box(0.05, 0.02, 0.85), ST, { pos: [-0.5, 0.02, -0.05], rot: [0, 0.2, 0] });
      deadLantern(b, 0.48, 0.09, 0.2, true);
      b.add('root', sphere(0.22, 7, 3), A, { pos: [0.05, 0.22, 0.18], scale: [1, 0.25, 1.2] });
    } else if (v === 1) {
      b.add('root', box(0.36, 0.16, 0.3), PAL.leather, { pos: [0, 0.09, -0.22] });
      for (const s of [-1, 1]) {
        b.add('root', cyl(0.075, 0.065, 0.7, 6), PAL.leather, { pos: [s * 0.11, 0.08, 0.2], rot: [Math.PI / 2, 0, s * 0.08] });
        b.add('root', sphere(0.11, 6, 4), ST, { pos: [s * 0.24, 0.62, -0.3] });
        b.add('root', cyl(0.05, 0.045, 0.45, 5), I, { pos: [s * 0.24, 0.36, -0.14], rot: [0.5, 0, 0] });
      }
      b.add('root', box(0.42, 0.5, 0.22), I, { pos: [0, 0.42, -0.32], rot: [-0.12, 0, 0] });
      b.add('root', box(0.5, 0.75, 0.04), PAL.cloth, { pos: [0, 0.4, -0.45], rot: [-0.1, 0, 0] });
      b.add('root', sphere(0.14, 7, 5), ST, { pos: [0.03, 0.74, -0.2], rot: [0.5, 0, 0.2] });
      deadLantern(b, 0, 0.26, 0.02, false);
      b.add('root', sphere(0.16, 6, 3), A, { pos: [0.03, 0.85, -0.22], scale: [1, 0.3, 1] });
      for (const s of [-1, 1]) b.add('root', sphere(0.12, 6, 3), A, { pos: [s * 0.24, 0.72, -0.3], scale: [1, 0.3, 1] });
    } else {
      b.add('root', box(0.36, 0.14, 0.55), PAL.leather, { pos: [0, 0.07, -0.18] });
      b.add('root', box(0.34, 0.4, 0.18), PAL.leather, { pos: [0, 0.32, 0.0] });
      b.add('root', box(0.5, 0.75, 0.04), PAL.cloth, { pos: [0, 0.55, -0.16], rot: [0.12, 0, 0] });
      b.add('root', box(0.42, 0.5, 0.26), I, { pos: [0, 0.76, 0.06], rot: [0.28, 0, 0] });
      b.add('root', sphere(0.14, 7, 5), ST, { pos: [0, 1.08, 0.22], rot: [0.6, 0, 0] });
      for (const s of [-1, 1]) {
        b.add('root', sphere(0.11, 6, 4), ST, { pos: [s * 0.25, 0.97, 0.1] });
        b.add('root', cyl(0.05, 0.045, 0.48, 5), I, { pos: [s * 0.13, 0.86, 0.3], rot: [1.0, 0, s * 0.4] });
      }
      // the sword planted point-down in front of him, both hands on the pommel
      b.add('root', box(0.06, 0.82, 0.02), ST, { pos: [0, 0.41, 0.46] });
      b.add('root', box(0.3, 0.04, 0.05), I, { pos: [0, 0.84, 0.46] });
      b.add('root', cyl(0.03, 0.03, 0.16, 5), PAL.leather, { pos: [0, 0.94, 0.46] });
      deadLantern(b, 0.42, 0.11, 0.15, false);
      b.add('root', sphere(0.15, 6, 3), A, { pos: [0, 1.17, 0.22], scale: [1, 0.3, 1] });
      for (const s of [-1, 1]) b.add('root', sphere(0.11, 6, 3), A, { pos: [s * 0.25, 1.05, 0.1], scale: [1, 0.3, 1] });
    }
    return b.buildStatic();
  });
}

/** A splinter of the fallen sun, half sunk into the floor: slag crust around a heart that still glows. */
export function sunShardGeometry(v: number): THREE.BufferGeometry {
  return cached('sunShard' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(900 + v);
    const tilt = 0.25 + v * 0.15;
    b.add('root', octa(0.5), PAL.ember, { pos: [0, 0.55, 0], scale: [0.8, 1.35, 0.7], rot: [tilt, v * 0.8, tilt * 0.6], glow: 0.5 });
    b.add('root', octa(0.24), PAL.emberLight, { pos: [0.05, 1.02, 0.12], scale: [0.7, 1.4, 0.7], rot: [tilt, 0.4, tilt], glow: 0.6 });
    // crust plates around it, leaving glowing gaps
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rnd() * 0.4;
      const h = 0.25 + rnd() * 0.5;
      b.add('root', box(0.34, h, 0.12), i % 2 ? S : SL, { pos: [Math.cos(a) * 0.42, h * 0.45, Math.sin(a) * 0.42], rot: [0, -a + Math.PI / 2, (rnd() - 0.5) * 0.5] });
    }
    b.add('root', sphere(0.85, 10, 3), PAL.emberDeep, { pos: [0, 0.004, 0], scale: [1, 0.02, 1], glow: 0.45 });
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 0.75 + rnd() * 0.25;
      b.add('root', dodeca(0.08 + rnd() * 0.06), S, { pos: [Math.cos(a) * d, 0.03, Math.sin(a) * d], scale: [1.3, 0.5, 1] });
    }
    return b.buildStatic();
  });
}
