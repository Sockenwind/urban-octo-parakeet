import { box, cone as flameGeo, cyl, ico, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, prism, slab, type Field } from '../sdf';
import { drip } from './cathedralSculpt';

const CROWN: [number, number, number, number][] = [
  // x, y, z, height of the candles of her crown and shoulders
  [0, 3.18, -0.05, 0.42],
  [-0.24, 3.07, 0.0, 0.32],
  [0.24, 3.07, 0.0, 0.34],
  [-0.42, 2.9, -0.08, 0.26],
  [0.42, 2.9, -0.08, 0.28],
  [-0.78, 2.56, -0.1, 0.3],
  [0.8, 2.58, -0.1, 0.24],
  [-0.62, 2.62, 0.2, 0.2],
  [0.6, 2.63, 0.2, 0.22],
];

function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0, 0]);
  f.joint('armL', 'body', [-0.82, 2.35, 0.1]);
  f.joint('armR', 'body', [0.82, 2.35, 0.1]);
  f.joint('halo', 'body', [0, 3.0, -0.45]);
  f.socket('core', 'body', [0, 1.95, 0.6]);
  f.socket('hand', 'armR', [0, -1.45, 0.25]);
  CROWN.slice(0, 3).forEach(([x, y, z, h], i) => f.socket('flame' + i, 'body', [x, y + h + 0.1, z]));
  return f;
}

/**
 * Die Wachsheilige: a giant saint of molten candles. No legs: a mound of wax she glides on, a robe of wax running
 * down in long folds, a split in her chest with the glowing heart behind it, a veiled head with a hollow for a face
 * and two flames in it, a gilt diadem, a crown and shoulders of burning candles standing in their own wax, and a
 * broken gilt halo turning behind her. Her open hands pour wax. 3.6 m tall.
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  // the mound: a puddle of old wax with lobes where it ran out, cut flat on the floor
  const flat = (g: Field): Field => {
    const out: Field = (x, y, z) => Math.max(g(x, y, z), -y);
    out.bound = g.bound;
    return out;
  };
  f.add(flat(ellipsoid([0, 0.05, 0], [1.1, 0.42, 1.05])), { ...B, color: PAL.waxDeep, blend: 0 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const r = 0.92 + (i % 3) * 0.06;
    f.add(flat(ellipsoid([Math.sin(a) * r, 0.04, Math.cos(a) * r], [0.34, 0.15, 0.4], [0, a, 0])), { ...B, color: i % 2 ? PAL.waxShade : PAL.waxDeep, blend: 0.12 });
  }
  // the robe: faceted wax rising out of the mound, narrow at the waist, broad at the shoulders
  f.add(prism([0, 0.25, 0], [0, 1.9, 0.02], 0.78, 0.5, 9, 0.17), { ...B, color: PAL.waxShade, blend: 0.18 });
  f.add(prism([0, 1.85, 0.02], [0, 2.4, 0.0], 0.5, 0.64, 9, 0.17), { ...B, color: PAL.waxShade, blend: 0.1 });
  f.add(cone([0, 2.35, 0], [0, 2.62, 0.02], 0.6, 0.26), { ...B, color: PAL.waxShade, blend: 0.1 });
  for (const s of [-1, 1]) f.add(ellipsoid([0.66 * s, 2.4, 0], [0.42, 0.3, 0.38]), { ...B, color: PAL.waxDeep, blend: 0.14 });
  // folds of the robe: long runs of wax, thicker below, running out into the mound
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    f.add(cone([sx * 0.5, 2.05, sz * 0.5], [sx * 0.8, 0.3 + (i % 3) * 0.06, sz * 0.78], 0.06, 0.11), { ...B, color: i % 2 ? PAL.waxDeep : PAL.waxOld, blend: 0.07 });
  }
  // the heart: a split in the wax, glowing deep inside, the core behind it
  f.cut(slab([0, 1.97, 0.55], [0.085, 0.27, 0.22], 0.04), { bone: 'body', blend: 0.04 });
  f.paint(slab([0, 1.97, 0.5], [0.12, 0.3, 0.24], 0.04), PAL.emberDeep, 1.6);
  f.part('body', ico(0.16, 0), PAL.emberLight, { pos: [0, 1.95, 0.36], glow: 2.8 });
  // the head: a smooth oval under a veil that falls to the shoulders, a dark hollow for the face, two flames in it
  f.add(cone([0, 2.92, -0.04], [0, 2.42, -0.1], 0.3, 0.52), { ...B, color: PAL.waxShade, blend: 0.08 });
  f.add(ellipsoid([0, 2.83, 0.05], [0.32, 0.4, 0.33]), { ...B, color: PAL.waxOld, blend: 0.08 });
  f.cut(ellipsoid([0, 2.79, 0.33], [0.19, 0.24, 0.14]), { bone: 'body', blend: 0.04 });
  f.paint(ellipsoid([0, 2.79, 0.3], [0.21, 0.26, 0.16]), PAL.void);
  for (const s of [-1, 1]) f.part('body', ico(0.04, 0), PAL.flame, { pos: [0.08 * s, 2.83, 0.28], glow: 3 });
  f.part('body', torus(0.33, 0.045, 3, 12, Math.PI), PAL.gilt, { pos: [0, 2.98, 0.08], rot: [0.2, 0, 0], glow: 0.3 });
  // candles of the crown and the shoulders, each standing in a lump of its own wax
  CROWN.forEach(([x, y, z, h], i) => {
    f.add(ball([x, y + 0.02, z], 0.1), { ...B, color: i % 2 ? PAL.waxOld : PAL.wax, blend: 0.08 });
    f.part('body', cyl(0.055, 0.07, h, 6), i % 2 ? PAL.waxOld : PAL.wax, { pos: [x, y + h / 2, z] });
    f.part('body', flameGeo(0.04, 0.12, 4), PAL.flame, { pos: [x, y + h + 0.07, z], glow: 1.7 });
  });
  // the broken halo: a gilt ring with half its rays
  f.part('halo', torus(0.78, 0.05, 3, 16, Math.PI * 1.4), PAL.gilt, { rot: [0, 0, 0.5], glow: 0.5 });
  for (let i = 0; i < 7; i++) {
    const a = 0.5 + (i / 7) * Math.PI * 1.4;
    f.part('halo', box(0.06, 0.34, 0.04), PAL.gilt, { pos: [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0], rot: [0, 0, a - Math.PI / 2], glow: 0.4 });
  }
  // arms: long sleeves of wax widening to the cuff, open hands that pour
  for (const s of [-1, 1]) {
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.82 * s;
    f.add(ball([x, 2.35, 0.1], 0.22), { ...A, color: PAL.waxShade, blend: 0 });
    f.add(cone([x, 2.35, 0.1], [x, 1.58, 0.15], 0.2, 0.17), { ...A, color: PAL.waxShade, blend: 0.06 });
    f.add(prism([x, 1.62, 0.15], [x, 0.98, 0.22], 0.17, 0.26, 7), { ...A, color: PAL.waxDeep, blend: 0.05 });
    f.add(slab([x, 0.93, 0.3], [0.12, 0.06, 0.15], 0.04), { ...A, color: PAL.waxShade, blend: 0.05 });
    for (let i = 0; i < 4; i++) {
      const a = s * 2.1 + i * 2.4;
      const l = 0.25 + ((i * 3 + (s > 0 ? 1 : 0)) % 4) * 0.07;
      const top: [number, number, number] = [x + Math.sin(a) * 0.08, 0.92, 0.3 + Math.cos(a) * 0.06];
      drip(f, arm, top, [top[0], 0.92 - l, top[2] + 0.02], 0.05, i % 2 ? PAL.waxOld : PAL.waxShade);
    }
  }
}

export const WACHSHEILIGE: FigureSpec = {
  skeleton,
  sculpt,
  mesh: { cell: 0.04, min: [-1.4, -0.02, -1.3], max: [1.4, 3.3, 1.3], tol: 0.012 },
  material: { roughness: 0.68, metalness: 0.05 },
  height: 3.6,
};
