import type * as THREE from 'three';
import { FigureBuilder, box, cone, cyl, dodeca, sphere, torus } from '../kit';
import { PAL } from '../palette';
import { seededRandom } from '../noise';
import { cached } from './props';
import type { FlameSpot } from './roomProps';

// Furnishings of the sunken sun cathedral (act 2). Static geometries, merged into the level mesh like the
// mine's. Wall pieces: origin in front of the wall, local +z points into the room.

// carved marble seen up close under the lantern: the darker vein tone, pale marble would burn out white
const M = PAL.marbleVein;
const MD = PAL.marbleDark;
const G = PAL.gilt;

/**
 * One metre of a pew, long along local x, the backrest at local +z. v: 1 end board at local −x,
 * 2 at +x, 3 both (a pew one tile long).
 */
export function pewGeometry(v: number): THREE.BufferGeometry {
  return cached('pew' + v, () => {
    const b = new FigureBuilder();
    b.add('root', box(1.0, 0.07, 0.44), PAL.woodLight, { pos: [0, 0.46, -0.02] });
    b.add('root', box(1.0, 0.5, 0.06), PAL.wood, { pos: [0, 0.76, 0.21], rot: [-0.12, 0, 0] });
    b.add('root', box(1.0, 0.06, 0.1), PAL.woodLight, { pos: [0, 1.02, 0.25] });
    b.add('root', box(1.0, 0.24, 0.04), PAL.wood, { pos: [0, 0.3, -0.2] });
    // the kneeler in front
    b.add('root', box(1.0, 0.08, 0.14), PAL.wood, { pos: [0, 0.12, -0.42] });
    for (const s of [-1, 1]) {
      if (!(v & (s < 0 ? 1 : 2))) continue;
      b.add('root', box(0.07, 1.05, 0.62), PAL.wood, { pos: [s * 0.47, 0.52, 0.0] });
      b.add('root', sphere(0.07, 5, 3), G, { pos: [s * 0.47, 1.1, 0.24] });
    }
    return b.buildStatic();
  });
}

/** Sarcophagus three tiles long (local z): 0 with the effigy of a saint, 1 lid pushed aside, 2 a gilt sun. */
export function sarcophagusGeometry(v: number): THREE.BufferGeometry {
  return cached('sarcophagus' + v, () => {
    const b = new FigureBuilder();
    b.add('root', box(1.0, 0.16, 2.8), MD, { pos: [0, 0.08, 0] });
    b.add('root', box(0.86, 0.62, 2.62), M, { pos: [0, 0.47, 0] });
    for (const z of [-0.9, 0, 0.9]) for (const s of [-1, 1]) b.add('root', box(0.04, 0.4, 0.5), MD, { pos: [s * 0.44, 0.47, z] });
    if (v === 1) {
      // the lid slid off one side and cracked; the dark inside shows
      b.add('root', box(0.7, 0.04, 2.4), PAL.void, { pos: [0, 0.79, 0] });
      b.add('root', box(0.96, 0.14, 1.5), M, { pos: [0.45, 0.7, 0.55], rot: [0.05, 0.2, -0.45] });
      b.add('root', box(0.96, 0.14, 1.1), M, { pos: [0.7, 0.32, -0.75], rot: [0.1, -0.3, -1.1] });
    } else {
      b.add('root', box(0.98, 0.14, 2.76), M, { pos: [0, 0.85, 0] });
      if (v === 0) {
        // the effigy: body, folded hands, head on a cushion
        b.add('root', box(0.42, 0.18, 1.5), M, { pos: [0, 1.0, -0.1] });
        b.add('root', box(0.2, 0.12, 0.14), M, { pos: [0, 1.15, 0.2] });
        b.add('root', box(0.36, 0.08, 0.3), MD, { pos: [0, 0.96, 0.95] });
        b.add('root', sphere(0.15, 6, 4), M, { pos: [0, 1.08, 0.86] });
        b.add('root', torus(0.17, 0.02, 3, 10), G, { pos: [0, 1.08, 1.0], rot: [0, 0, 0] });
      } else {
        b.add('root', torus(0.24, 0.035, 3, 12), G, { pos: [0, 0.93, 0], rot: [Math.PI / 2, 0, 0] });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          b.add('root', box(0.04, 0.02, 0.2), G, { pos: [Math.sin(a) * 0.38, 0.93, Math.cos(a) * 0.38], rot: [0, a, 0] });
        }
      }
    }
    return b.buildStatic();
  });
}

/** A saint on a plinth in a wall niche, facing +z; v 1: the head broken off, lying at the feet. */
export function statueGeometry(v: number): THREE.BufferGeometry {
  return cached('statue' + v, () => {
    const b = new FigureBuilder();
    b.add('root', box(0.86, 0.42, 0.7), MD, { pos: [0, 0.21, 0] });
    b.add('root', box(0.78, 0.08, 0.62), M, { pos: [0, 0.46, 0] });
    // robe, mantle over the shoulders, hands raised in blessing
    b.add('root', cyl(0.2, 0.34, 1.3, 8), M, { pos: [0, 1.15, 0] });
    b.add('root', cyl(0.26, 0.2, 0.4, 8), M, { pos: [0, 1.95, 0] });
    b.add('root', box(0.2, 0.08, 0.24), M, { pos: [0, 1.62, 0.2], rot: [0.5, 0, 0] });
    b.add('root', cyl(0.06, 0.07, 0.42, 5), M, { pos: [0.24, 1.75, 0.14], rot: [0.9, 0, -0.3] });
    b.add('root', cyl(0.06, 0.07, 0.42, 5), M, { pos: [-0.24, 1.75, 0.14], rot: [0.9, 0, 0.3] });
    if (v === 1) b.add('root', sphere(0.13, 6, 4), M, { pos: [0.26, 0.6, 0.22] });
    else b.add('root', sphere(0.13, 6, 4), M, { pos: [0, 2.3, 0.02] });
    // the halo stays even where the head is gone
    b.add('root', torus(0.24, 0.025, 3, 12), G, { pos: [0, 2.34, -0.14], glow: 0.25 });
    return b.buildStatic();
  });
}

const GLASS = [PAL.glassBlue, PAL.glassRose, PAL.glassAmber];

/**
 * Lancet window with stained glass on the wall face, lit from behind (glowing panes). The colour scheme
 * by v (0–2); v 3: broken, half the panes gone.
 */
export function windowGeometry(v: number): THREE.BufferGeometry {
  return cached('window' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(700 + v);
    const W = 0.72;
    const y0 = 0.95;
    const H = 1.45;
    // stone frame and sill
    b.add('root', box(W + 0.2, 0.1, 0.16), M, { pos: [0, y0 - 0.05, 0.02] });
    for (const s of [-1, 1]) b.add('root', box(0.1, H + 0.1, 0.12), M, { pos: [s * (W / 2 + 0.05), y0 + H / 2, 0.0] });
    // pointed arch: two leaning stones
    for (const s of [-1, 1]) b.add('root', box(0.1, 0.56, 0.12), M, { pos: [s * 0.2, y0 + H + 0.2, 0.0], rot: [0, 0, s * 0.62] });
    const main = GLASS[v % 3];
    const second = GLASS[(v + 1) % 3];
    const cols = 3;
    const rows = 5;
    const pw = W / cols;
    const ph = H / rows;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (v === 3 && rnd() < 0.5) continue;
        const centre = c === 1 && r >= 1 && r <= 3;
        const col = centre ? (r === 2 ? PAL.glassAmber : second) : (r + c) % 2 ? main : PAL.glassBlue;
        b.add('root', box(pw - 0.03, ph - 0.03, 0.02), v === 3 ? GLASS[Math.floor(rnd() * 3)] : col, { pos: [-W / 2 + pw * (c + 0.5), y0 + ph * (r + 0.5), -0.02], glow: 0.75 });
      }
    // the tip of the arch: one amber pane (a sun)
    if (v !== 3) b.add('root', cyl(0.13, 0.13, 0.02, 6), PAL.glassAmber, { pos: [0, y0 + H + 0.2, -0.02], rot: [Math.PI / 2, 0, 0], glow: 0.9 });
    // lead cames
    for (let c = 1; c < cols; c++) b.add('root', box(0.02, H, 0.03), PAL.charcoal, { pos: [-W / 2 + pw * c, y0 + H / 2, 0.0] });
    for (let r = 1; r < rows; r++) b.add('root', box(W, 0.02, 0.03), PAL.charcoal, { pos: [0, y0 + ph * r, 0.0] });
    if (v === 3)
      for (let i = 0; i < 5; i++)
        b.add('root', box(0.08 + rnd() * 0.08, 0.01, 0.06 + rnd() * 0.06), GLASS[i % 3], { pos: [(rnd() - 0.5) * 0.8, 0.01, 0.2 + rnd() * 0.4], rot: [0, rnd() * 3, 0], glow: 0.35 });
    return b.buildStatic();
  });
}

const CANDELABRUM: [number, number][] = [
  [0, 0],
  [0.32, 0],
  [-0.32, 0],
  [0, 0.32],
  [0, -0.32],
];

/** Tall iron candelabrum with five candles on gilt arms. */
export function candelabrumGeometry(): THREE.BufferGeometry {
  return cached('candelabrum', () => {
    const b = new FigureBuilder();
    b.add('root', cyl(0.12, 0.3, 0.14, 6), PAL.iron, { pos: [0, 0.07, 0] });
    b.add('root', cyl(0.035, 0.045, 1.6, 6), PAL.iron, { pos: [0, 0.9, 0] });
    b.add('root', sphere(0.07, 6, 4), G, { pos: [0, 1.0, 0] });
    b.add('root', box(0.7, 0.04, 0.04), G, { pos: [0, 1.66, 0] });
    b.add('root', box(0.04, 0.04, 0.7), G, { pos: [0, 1.66, 0] });
    for (const [x, z] of CANDELABRUM) {
      b.add('root', cyl(0.06, 0.04, 0.05, 6), G, { pos: [x, 1.7, z] });
      b.add('root', cyl(0.03, 0.035, 0.22, 6), PAL.wax, { pos: [x, 1.83, z] });
      b.add('root', cone(0.02, 0.06, 4), PAL.flame, { pos: [x, 1.97, z], glow: 3 });
    }
    return b.buildStatic();
  });
}

export function candelabrumFlames(): FlameSpot[] {
  return CANDELABRUM.map(([x, z]) => ({ x, y: 1.99, z, s: 0.32 }));
}

/** Pool of old candle wax on the floor; v ≥ 1 with stumps, v 2 one still burning. */
export function waxPoolGeometry(v: number): THREE.BufferGeometry {
  return cached('waxPool' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(720 + v);
    for (let i = 0; i < 5; i++) {
      const r = 0.22 + rnd() * 0.3;
      // old, grimy wax: pale cream would burn out white under the lantern
      b.add('root', sphere(r, 7, 3), i === 0 ? PAL.waxOld : PAL.waxShade, { pos: [(rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7], scale: [1, 0.07, 0.8 + rnd() * 0.4] });
    }
    if (v >= 1)
      for (let i = 0; i < 3; i++) {
        const h = 0.08 + rnd() * 0.16;
        b.add('root', cyl(0.05, 0.08, h, 6), PAL.waxOld, { pos: [(rnd() - 0.5) * 0.5, h / 2, (rnd() - 0.5) * 0.5] });
      }
    if (v === 2) {
      b.add('root', cyl(0.04, 0.05, 0.3, 6), PAL.wax, { pos: [0.05, 0.15, 0.02] });
      b.add('root', cone(0.02, 0.06, 4), PAL.flame, { pos: [0.05, 0.34, 0.02], glow: 3 });
    }
    return b.buildStatic();
  });
}

export const WAX_FLAME: FlameSpot = { x: 0.05, y: 0.36, z: 0.02, s: 0.3 };

/** Shards of stained glass on the floor, still glowing faintly, and a twisted piece of lead. */
export function shardsGeometry(v: number): THREE.BufferGeometry {
  return cached('shards' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(740 + v);
    for (let i = 0; i < 9; i++)
      b.add('root', box(0.06 + rnd() * 0.12, 0.012, 0.05 + rnd() * 0.1), GLASS[(i + v) % 3], {
        pos: [(rnd() - 0.5) * 0.9, 0.008, (rnd() - 0.5) * 0.9],
        rot: [0, rnd() * Math.PI, 0],
        glow: 0.45,
      });
    b.add('root', box(0.5, 0.02, 0.02), PAL.charcoal, { pos: [0.1, 0.01, -0.1], rot: [0, 0.7, 0] });
    b.add('root', box(0.3, 0.02, 0.02), PAL.charcoal, { pos: [-0.05, 0.01, 0.12], rot: [0, -0.4, 0] });
    if (v === 2) b.add('root', dodeca(0.12), M, { pos: [0.3, 0.06, 0.25], scale: [1, 0.6, 1] });
    return b.buildStatic();
  });
}

/** Round marble column of the nave: square base, fluted-looking shaft, gilt ring, capital. */
export function columnGeometry(): THREE.BufferGeometry {
  return cached('column', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.96, 0.22, 0.96), MD, { pos: [0, 0.11, 0] });
    b.add('root', cyl(0.42, 0.46, 0.16, 10), M, { pos: [0, 0.3, 0] });
    b.add('root', cyl(0.34, 0.37, 2.5, 10), M, { pos: [0, 1.62, 0] });
    b.add('root', cyl(0.38, 0.38, 0.06, 10), G, { pos: [0, 2.6, 0] });
    b.add('root', cyl(0.5, 0.36, 0.3, 10), M, { pos: [0, 3.0, 0] });
    b.add('root', box(1.0, 0.16, 1.0), MD, { pos: [0, 3.22, 0] });
    return b.buildStatic();
  });
}
