import * as THREE from 'three';
import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, dodeca, ico, lathe, octa, sphere, torus, type Rig } from '../kit';
import { PAL } from '../palette';
import { seededRandom } from '../noise';

/** Glutschale: bowl on a tripod with a bed of coals (glow is toggled via the material). */
export function buildBrazier(): Rig {
  const b = new FigureBuilder();
  b.joint('coals', 'root', [0, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.add('root', box(0.07, 0.95, 0.07), PAL.iron, { pos: [Math.sin(a) * 0.32, 0.44, Math.cos(a) * 0.32], rot: [Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32] });
  }
  b.add('root', torus(0.3, 0.03, 3, 8), PAL.iron, { pos: [0, 0.35, 0], rot: [Math.PI / 2, 0, 0] });
  b.add(
    'root',
    lathe(
      [
        [0.05, 0.78],
        [0.3, 0.82],
        [0.5, 0.98],
        [0.55, 1.1],
        [0.5, 1.1],
      ],
      8,
    ),
    PAL.rust,
  );
  const rnd = seededRandom(7);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 0.32;
    // deep coal colours: the brazier's own light hangs right above them, light ones burnt out to white
    b.add('coals', dodeca(0.09 + rnd() * 0.05), i % 3 === 0 ? PAL.ember : PAL.emberDeep, {
      pos: [Math.sin(a) * r, 1.02 + rnd() * 0.05, Math.cos(a) * r],
      glow: 0.42,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    b.add('coals', dodeca(0.1), PAL.charcoal, { pos: [Math.sin(a) * 0.38, 1.04, Math.cos(a) * 0.38] });
  }
  return b.build(makeFigureMaterial({ metalness: 0.3 }), 1.2);
}

/** Förderkorb: head frame with pulley wheel, rope and a barred cage. */
export function buildLift(): Rig {
  const b = new FigureBuilder();
  b.joint('wheel', 'root', [0, 3.15, 0]);
  const W = PAL.wood;
  for (const [x, z] of [
    [-0.75, -0.75],
    [0.75, -0.75],
    [-0.75, 0.75],
    [0.75, 0.75],
  ])
    b.add('root', box(0.16, 3.2, 0.16), W, { pos: [x, 1.6, z] });
  b.add('root', box(1.8, 0.18, 0.2), W, { pos: [0, 3.2, -0.75] });
  b.add('root', box(1.8, 0.18, 0.2), W, { pos: [0, 3.2, 0.75] });
  b.add('root', box(0.2, 0.18, 1.7), W, { pos: [0, 3.2, 0] });
  b.add('root', box(0.12, 0.12, 2.2), W, { pos: [-0.75, 1.4, 0], rot: [0.75, 0, 0] });
  b.add('root', box(0.12, 0.12, 2.2), W, { pos: [0.75, 1.4, 0], rot: [-0.75, 0, 0] });
  b.add('wheel', torus(0.42, 0.05, 3, 10), PAL.iron, { rot: [0, Math.PI / 2, 0] });
  for (let i = 0; i < 4; i++) b.add('wheel', box(0.04, 0.8, 0.04), PAL.iron, { rot: [(i / 4) * Math.PI, 0, 0] });
  b.add('root', cyl(0.025, 0.025, 1.6, 4), 0x8a7a5a, { pos: [0, 2.35, 0.42] });
  // cage
  b.add('root', box(1.2, 0.08, 1.2), PAL.iron, { pos: [0, 0.05, 0] });
  b.add('root', box(1.2, 0.08, 1.2), PAL.iron, { pos: [0, 1.55, 0] });
  for (let i = 0; i < 6; i++) {
    const t = -0.55 + (i / 5) * 1.1;
    b.add('root', box(0.04, 1.5, 0.04), PAL.iron, { pos: [t, 0.8, -0.58] });
    b.add('root', box(0.04, 1.5, 0.04), PAL.iron, { pos: [-0.58, 0.8, t] });
    b.add('root', box(0.04, 1.5, 0.04), PAL.iron, { pos: [0.58, 0.8, t] });
  }
  b.add('root', box(0.18, 0.18, 0.18), PAL.ember, { pos: [0, 1.75, 0.6], glow: 1.4 });
  return b.build(makeFigureMaterial({ metalness: 0.2 }), 3.3);
}

export function buildChest(): Rig {
  const b = new FigureBuilder();
  b.joint('lid', 'root', [0, 0.5, -0.3]);
  b.add('root', box(0.9, 0.5, 0.6), PAL.wood, { pos: [0, 0.25, 0] });
  b.add('root', box(0.94, 0.07, 0.64), PAL.iron, { pos: [0, 0.08, 0] });
  b.add('root', box(0.94, 0.07, 0.64), PAL.iron, { pos: [0, 0.42, 0] });
  b.add('root', box(0.12, 0.14, 0.04), PAL.brass, { pos: [0, 0.42, 0.31] });
  b.add('lid', box(0.92, 0.18, 0.62), PAL.woodLight, { pos: [0, 0.09, 0.3] });
  b.add('lid', box(0.07, 0.2, 0.66), PAL.iron, { pos: [-0.3, 0.09, 0.3] });
  b.add('lid', box(0.07, 0.2, 0.66), PAL.iron, { pos: [0.3, 0.09, 0.3] });
  return b.build(makeFigureMaterial({ metalness: 0.2 }), 0.7);
}

/**
 * Journal page where a miner fell: bones, a satchel and loose sheets. Joint 'sheets' is hidden
 * once the page is picked up; the top sheet glows faintly so the find reads in the dark.
 */
export function buildPage(): Rig {
  const b = new FigureBuilder();
  b.joint('sheets', 'root', [0, 0, 0]);
  const rnd = seededRandom(77);
  for (let i = 0; i < 4; i++)
    b.add('root', cyl(0.025, 0.03, 0.34 + rnd() * 0.18, 4), PAL.bone, { pos: [-0.28 + rnd() * 0.2, 0.03, -0.1 + (rnd() - 0.5) * 0.4], rot: [Math.PI / 2, rnd() * 3, 0] });
  b.add('root', sphere(0.11, 5, 4), PAL.bone, { pos: [-0.34, 0.09, 0.16], scale: [1, 0.9, 1.15], rot: [0.4, 0.8, 0] });
  b.add('root', box(0.04, 0.03, 0.02), PAL.void, { pos: [-0.29, 0.12, 0.27], rot: [0, 0.8, 0] });
  b.add('root', box(0.3, 0.12, 0.2), PAL.leather, { pos: [0.18, 0.06, -0.22], rot: [0, 0.5, 0.1] });
  b.add('root', box(0.3, 0.03, 0.12), PAL.leather, { pos: [0.24, 0.13, -0.13], rot: [0.3, 0.5, 0] });
  b.add('sheets', box(0.3, 0.012, 0.4), PAL.linen, { pos: [0.02, 0.01, 0.1], rot: [0, -0.35, 0] });
  b.add('sheets', box(0.28, 0.012, 0.38), PAL.bone, { pos: [0.08, 0.025, 0.14], rot: [0, 0.2, 0], glow: 0.35 });
  b.add('sheets', box(0.16, 0.006, 0.012), PAL.charcoal, { pos: [0.08, 0.033, 0.08], rot: [0, 0.2, 0] });
  b.add('sheets', box(0.18, 0.006, 0.012), PAL.charcoal, { pos: [0.07, 0.033, 0.13], rot: [0, 0.2, 0] });
  b.add('sheets', box(0.12, 0.006, 0.012), PAL.charcoal, { pos: [0.09, 0.033, 0.18], rot: [0, 0.2, 0] });
  return b.build(makeFigureMaterial({ metalness: 0 }), 0.3);
}

/** Glutrune on the ground: a dark shard with a glowing vein, hovering over a scorched ring. Joint 'stone' bobs and turns. */
export function buildRune(): Rig {
  const b = new FigureBuilder();
  b.joint('stone', 'root', [0, 0.62, 0]);
  b.add('root', cyl(0.3, 0.36, 0.05, 7), PAL.charcoal, { pos: [0, 0.025, 0] });
  b.add('root', torus(0.3, 0.02, 3, 14), PAL.emberDeep, { pos: [0, 0.055, 0], rot: [Math.PI / 2, 0, 0], glow: 0.12 });
  b.add('stone', octa(0.25), PAL.stoneDark, { scale: [0.75, 1.55, 0.75] });
  b.add('stone', torus(0.19, 0.02, 3, 7), PAL.emberDeep, { rot: [Math.PI / 2, 0, 0], glow: 0.6 });
  b.add('stone', box(0.02, 0.32, 0.21), PAL.ember, { pos: [0, 0.02, 0], rot: [0, 0.4, 0], glow: 0.7 });
  return b.build(makeFigureMaterial({ metalness: 0.1 }), 0.4);
}

// ---------- static decor geometries (merged into one level mesh)

const staticCache = new Map<string, THREE.BufferGeometry>();

export function cached(key: string, mk: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = staticCache.get(key);
  if (!g) {
    g = mk();
    staticCache.set(key, g);
  }
  return g;
}

/** Support beam against a wall; local +z points away from the wall. */
export function beamGeometry(v: number): THREE.BufferGeometry {
  return cached('beam' + v, () => {
    const b = new FigureBuilder();
    const h = 3.0 + v * 0.1;
    b.add('root', box(0.24, h, 0.22), PAL.wood, { pos: [-0.45, h / 2, 0.02] });
    b.add('root', box(0.24, h, 0.22), PAL.wood, { pos: [0.45, h / 2, 0.02] });
    b.add('root', box(1.3, 0.24, 0.26), PAL.woodLight, { pos: [0, h - 0.15, 0.04] });
    b.add('root', box(0.08, 0.5, 0.08), PAL.iron, { pos: [0.45, 1.7, 0.15] });
    if (v === 1) {
      b.add('root', box(0.12, 0.2, 0.12), PAL.brass, { pos: [0.45, 1.85, 0.2] });
      b.add('root', sphere(0.05, 4, 3), PAL.ember, { pos: [0.45, 1.85, 0.27], glow: 2 });
    }
    return b.buildStatic();
  });
}

export function crystalGeometry(v: number): THREE.BufferGeometry {
  return cached('crystal' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(100 + v);
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const h = 0.35 + rnd() * 0.55;
      const a = rnd() * Math.PI * 2;
      const r = rnd() * 0.15;
      b.add('root', octa(0.11 + rnd() * 0.06), rnd() < 0.3 ? 0xe6f0f2 : PAL.salt, {
        pos: [Math.sin(a) * r, h * 0.45, Math.cos(a) * r],
        scale: [1, h * 4.5, 1],
        rot: [(rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7],
        glow: 0.08,
      });
    }
    b.add('root', dodeca(0.18), PAL.stoneDark, { pos: [0, 0.05, 0], scale: [1.2, 0.5, 1.2] });
    return b.buildStatic();
  });
}

export function barrelGeometry(): THREE.BufferGeometry {
  return cached('barrel', () => {
    const b = new FigureBuilder();
    b.add('root', lathe([[0, 0], [0.24, 0], [0.29, 0.35], [0.24, 0.72], [0, 0.72]], 8), PAL.woodLight);
    b.add('root', torus(0.265, 0.02, 3, 8), PAL.iron, { pos: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0] });
    b.add('root', torus(0.265, 0.02, 3, 8), PAL.iron, { pos: [0, 0.57, 0], rot: [Math.PI / 2, 0, 0] });
    return b.buildStatic();
  });
}

export function crateGeometry(): THREE.BufferGeometry {
  return cached('crate', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.6, 0.55, 0.6), PAL.wood, { pos: [0, 0.275, 0] });
    for (const z of [-0.31, 0.31]) b.add('root', box(0.62, 0.08, 0.03), PAL.woodLight, { pos: [0, 0.275, z], rot: [0, 0, 0.72] });
    for (const x of [-0.31, 0.31]) b.add('root', box(0.03, 0.08, 0.62), PAL.woodLight, { pos: [x, 0.275, 0], rot: [0.72, 0, 0] });
    return b.buildStatic();
  });
}

export function railGeometry(): THREE.BufferGeometry {
  return cached('rail', () => {
    const b = new FigureBuilder();
    b.add('root', box(0.08, 0.05, 1.0), PAL.iron, { pos: [-0.3, 0.06, 0] });
    b.add('root', box(0.08, 0.05, 1.0), PAL.iron, { pos: [0.3, 0.06, 0] });
    b.add('root', box(0.9, 0.05, 0.16), PAL.wood, { pos: [0, 0.025, -0.25] });
    b.add('root', box(0.9, 0.05, 0.16), PAL.wood, { pos: [0, 0.025, 0.25] });
    return b.buildStatic();
  });
}

export function bonesGeometry(v: number): THREE.BufferGeometry {
  return cached('bones' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(300 + v);
    for (let i = 0; i < 5; i++) {
      b.add('root', cyl(0.025, 0.03, 0.4 + rnd() * 0.2, 4), PAL.bone, {
        pos: [(rnd() - 0.5) * 0.6, 0.03, (rnd() - 0.5) * 0.6],
        rot: [Math.PI / 2, rnd() * 3, 0],
      });
    }
    b.add('root', sphere(0.11, 5, 4), PAL.bone, { pos: [0.1, 0.1, 0.05], scale: [1, 0.9, 1.15] });
    b.add('root', box(0.04, 0.03, 0.02), 0x111111, { pos: [0.06, 0.12, 0.17] });
    b.add('root', box(0.04, 0.03, 0.02), 0x111111, { pos: [0.14, 0.12, 0.17] });
    return b.buildStatic();
  });
}

/** Candle cluster; flame tips are reported via `candleFlames` for glow sprites. */
export function candlesGeometry(v: number): THREE.BufferGeometry {
  return cached('candles' + v, () => {
    const b = new FigureBuilder();
    for (const c of candleLayout(v)) {
      b.add('root', cyl(0.035, 0.04, c.h, 6), PAL.wax, { pos: [c.x, c.h / 2, c.z] });
      b.add('root', cone(0.022, 0.07, 4), PAL.flame, { pos: [c.x, c.h + 0.04, c.z], glow: 3 });
    }
    b.add('root', cyl(0.18, 0.2, 0.04, 7), PAL.wax, { pos: [0, 0.02, 0] });
    return b.buildStatic();
  });
}

export function candleLayout(v: number): { x: number; z: number; h: number }[] {
  const rnd = seededRandom(400 + v);
  const out: { x: number; z: number; h: number }[] = [];
  for (let i = 0; i < v; i++) out.push({ x: (rnd() - 0.5) * 0.3, z: (rnd() - 0.5) * 0.3, h: 0.12 + rnd() * 0.22 });
  return out;
}

export function rubbleGeometry(v: number): THREE.BufferGeometry {
  return cached('rubble' + v, () => {
    const b = new FigureBuilder();
    const rnd = seededRandom(500 + v);
    for (let i = 0; i < 4; i++)
      b.add('root', ico(0.07 + rnd() * 0.09), rnd() < 0.5 ? PAL.stoneLight : PAL.stone, {
        pos: [(rnd() - 0.5) * 0.4, 0.04, (rnd() - 0.5) * 0.4],
        scale: [1, 0.7, 1],
      });
    return b.buildStatic();
  });
}

export function staticDecorMaterial() {
  return makeFigureMaterial({ roughness: 0.85, metalness: 0.05 });
}
