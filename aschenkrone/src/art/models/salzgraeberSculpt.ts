import { cyl } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, hash3, prism, ring, slab, type Field, type Vec } from '../sdf';

const EYE = 0xff4a2a;
const LENS = 0x38342c;

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.95, 0]);
  f.joint('legL', 'root', [-0.12, 0.95, 0]);
  f.joint('legR', 'root', [0.12, 0.95, 0]);
  f.joint('armL', 'body', [-0.3, 0.52, 0]);
  f.joint('armR', 'body', [0.3, 0.52, 0]);
  return f;
}

/** A cluster of salt cubes growing out of a bone: `n` crystals around `at`, the first the largest. */
function crystals(f: SculptFigure, bone: string, at: Vec, n: number, size: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const h = (k: number) => hash3(seed * 3.1 + i * 1.7, k * 2.3, seed + k);
    const s = size * (1 - i * 0.16);
    const c: Vec = [at[0] + (h(1) - 0.5) * size * 2.2, at[1] + (h(2) - 0.5) * size * 2, at[2] + (h(3) - 0.5) * size * 2];
    f.add(slab(c, [s, s, s], 0.004, [h(4) * 3, h(5) * 3, h(6) * 3]), { bone, color: PAL.salt, glow: 0.05, blend: 0 });
  }
}

/**
 * Salzgräber: a dead miner the salt kept walking. Bare ribs under an open leather jerkin, a skull with embers deep in
 * its sockets under a rusted helmet whose lamp went out long ago, a pick in the right hand. Salt has grown over him
 * in pale cubes that keep a faint light of their own (what is left of him to see in the dark).
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  // pelvis, spine, ribs: bone; the rib gaps are cut in and darkened
  f.add(prism([0, 0.88, 0], [0, 1.02, 0], 0.11, 0.09, 6), { ...B, color: PAL.bone, blend: 0 });
  f.add(cone([0, 1.0, -0.04], [0, 1.16, -0.05], 0.038, 0.034), { ...B, color: PAL.bone, blend: 0.02 });
  f.add(prism([0, 1.12, 0], [0, 1.42, 0.02], 0.12, 0.155, 7, 0.2), { ...B, color: PAL.bone, blend: 0.03 });
  for (let i = 0; i < 4; i++) {
    const gap = slab([0, 1.17 + i * 0.065, 0.17], [0.2, 0.012, 0.05], 0.004, [0.15, 0, 0]);
    f.cut(gap, { bone: 'body', blend: 0.006 });
    f.paint(slab([0, 1.17 + i * 0.065, 0.17], [0.21, 0.017, 0.06], 0.004, [0.15, 0, 0]), PAL.charcoal);
  }
  // the jerkin: leather over back and flanks, open in front, its hem ragged
  const vest = prism([0, 1.08, -0.02], [0, 1.44, 0.0], 0.14, 0.175, 7, 0.2);
  const jerkin: Field = (x, y, z) => Math.max(vest(x, y, z), 1.06 + 0.04 * zig(x * 9 + z * 5) - y, z - 0.06 - Math.abs(x) * 0.9);
  jerkin.bound = vest.bound;
  f.add(jerkin, { ...B, color: PAL.leather, blend: 0 });
  for (const s of [-1, 1]) f.add(cone([0, 1.465, 0.07], [0.21 * s, 1.43, 0.02], 0.026, 0.028), { ...B, color: PAL.bone, blend: 0.01 });
  f.add(cone([0.17, 1.42, 0.12], [-0.13, 1.06, 0.13], 0.02, 0.02), { ...B, color: PAL.leather, blend: 0.005 });
  f.add(slab([0.02, 1.2, -0.19], [0.1, 0.11, 0.05], 0.02), { ...B, color: PAL.leather, blend: 0.01 });
  f.add(ring([0, 1.0, 0], 0.112, 0.022), { ...B, color: PAL.leather, blend: 0.005 });
  for (const z of [1, -1]) {
    const flap = slab([0, 0.86, 0.09 * z], [0.085, 0.1, 0.02], 0.008);
    const torn: Field = (x, y, zz) => Math.max(flap(x, y, zz), 0.77 + 0.05 * zig(x * 14) - y);
    torn.bound = flap.bound;
    f.add(torn, { ...B, color: PAL.leather, blend: 0.01 });
  }
  // neck and skull
  f.add(cone([0, 1.44, 0], [0, 1.55, 0.03], 0.036, 0.032), { ...B, color: PAL.bone, blend: 0.01 });
  f.add(ellipsoid([0, 1.63, 0.04], [0.095, 0.105, 0.115]), { ...B, color: PAL.bone, blend: 0.02 });
  f.add(slab([0, 1.545, 0.1], [0.062, 0.03, 0.048], 0.015), { ...B, color: PAL.bone, blend: 0.02 });
  for (const s of [-1, 1]) {
    f.cut(ball([0.04 * s, 1.632, 0.14], 0.03), { bone: 'body', blend: 0.01 });
    f.paint(ball([0.04 * s, 1.632, 0.125], 0.022), EYE, 2.2);
  }
  f.cut(ball([0, 1.592, 0.155], 0.016), { bone: 'body', blend: 0.006 });
  f.paint(slab([0, 1.528, 0.14], [0.045, 0.006, 0.03], 0.002), PAL.charcoal);
  // helmet: a rusted dome, a broad brim, the dead lamp
  const dome = ellipsoid([0, 1.68, 0.035], [0.125, 0.092, 0.14]);
  const helmet: Field = (x, y, z) => Math.max(dome(x, y, z), 1.668 - y);
  helmet.bound = dome.bound;
  f.add(helmet, { ...B, color: PAL.rust, metal: true, blend: 0 });
  f.part('body', cyl(0.18, 0.18, 0.018, 10), PAL.rust, { pos: [0, 0.717, 0.035] });
  f.add(prism([0, 1.715, 0.14], [0, 1.715, 0.205], 0.03, 0.037, 8), { ...B, color: PAL.iron, metal: true, blend: 0 });
  f.paint(ball([0, 1.715, 0.21], 0.032), LENS);
  // salt on the back, the shoulder blade and the helmet
  crystals(f, 'body', [-0.12, 1.36, -0.15], 4, 0.045, 1);
  crystals(f, 'body', [0.1, 1.22, -0.16], 3, 0.035, 2);
  crystals(f, 'body', [0.06, 1.77, -0.02], 2, 0.03, 3);

  for (const s of [1, -1]) {
    // arms: bare bones, a leather bracer, a bony hand
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.3 * s;
    const xe = x + 0.01 * s;
    f.add(ball([x, 1.46, 0], 0.045), { ...A, color: PAL.bone, blend: 0 });
    f.add(cone([x, 1.46, 0], [xe, 1.17, 0.01], 0.03, 0.026), { ...A, color: PAL.bone, blend: 0.015 });
    f.add(ball([xe, 1.16, 0.01], 0.038), { ...A, color: PAL.bone, blend: 0.015 });
    f.add(cone([xe, 1.16, 0.01], [xe, 0.88, 0.02], 0.028, 0.024), { ...A, color: PAL.bone, blend: 0.015 });
    f.add(prism([xe, 1.08, 0.012], [xe, 0.93, 0.018], 0.042, 0.037, 6), { ...A, color: PAL.leather, blend: 0.01 });
    f.add(slab([xe, 0.84, 0.03], [0.03, 0.04, 0.028], 0.012), { ...A, color: PAL.bone, blend: 0.015 });
    for (const dx of [-0.016, 0, 0.016]) f.spike(arm, [xe + dx, 0.81, 0.04], [xe + dx * 1.2, 0.75, 0.065], 0.011, PAL.bone);
    // legs: bones in ragged trousers, heavy boots
    const leg = s > 0 ? 'legR' : 'legL';
    const L = { bone: leg };
    const lx = 0.12 * s;
    f.add(cone([lx, 0.94, 0], [lx, 0.53, 0.015], 0.034, 0.03), { ...L, color: PAL.bone, blend: 0 });
    const thigh = prism([lx, 0.92, 0], [lx, 0.64, 0.01], 0.058, 0.046, 6, 0.3);
    const ragged: Field = (x, y, z) => Math.max(thigh(x, y, z), 0.66 + 0.04 * zig(Math.atan2(x - lx, z) * 1.5) - y);
    ragged.bound = thigh.bound;
    f.add(ragged, { ...L, color: PAL.cloth, blend: 0.01 });
    f.add(ball([lx, 0.52, 0.02], 0.042), { ...L, color: PAL.bone, blend: 0.01 });
    f.add(cone([lx, 0.52, 0.02], [lx, 0.17, 0], 0.03, 0.026), { ...L, color: PAL.bone, blend: 0.01 });
    f.add(prism([lx, 0.22, 0], [lx, 0.0, 0.02], 0.055, 0.06, 6), { ...L, color: PAL.leather, blend: 0.02 });
    f.add(slab([lx, 0.045, 0.08], [0.056, 0.045, 0.075], 0.025), { ...L, color: PAL.leather, blend: 0.03 });
  }
  crystals(f, 'armL', [-0.32, 1.02, 0.04], 3, 0.04, 4);
  crystals(f, 'legR', [0.13, 0.4, 0.04], 3, 0.038, 5);
  // the pick: a long shaft through the right hand, an iron head curving back at both ends
  const P = { bone: 'armR' };
  f.add(cone([0.31, 0.82, -0.14], [0.31, 0.82, 0.86], 0.022, 0.022), { ...P, color: PAL.woodLight, blend: 0 });
  f.add(slab([0.31, 0.83, 0.84], [0.032, 0.055, 0.038], 0.008), { ...P, color: PAL.iron, metal: true, blend: 0 });
  f.add(prism([0.31, 0.86, 0.84], [0.31, 1.2, 0.74], 0.032, 0.006, 4, Math.PI / 4), { ...P, color: PAL.iron, metal: true, blend: 0.01 });
  f.add(prism([0.31, 0.8, 0.84], [0.31, 0.46, 0.75], 0.032, 0.006, 4, Math.PI / 4), { ...P, color: PAL.iron, metal: true, blend: 0.01 });
}

export const SALZGRAEBER: FigureSpec = {
  skeleton,
  sculpt,
  mesh: { cell: 0.02, min: [-0.45, -0.02, -0.3], max: [0.45, 1.84, 0.92], tol: 0.009 },
  material: { roughness: 0.85, metalness: 0.05 },
  height: 1.75,
};
