import { box, cone as spike, sphere } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, prism, ring, slab, type Field } from '../sdf';

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

/** The same joints as the Aschenritter, so `poseHero` moves her; slighter and a head shorter. */
function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.92, 0]);
  f.joint('legL', 'root', [-0.1, 0.92, 0]);
  f.joint('legR', 'root', [0.1, 0.92, 0]);
  f.joint('armL', 'body', [-0.29, 0.53, 0]);
  f.joint('armR', 'body', [0.29, 0.53, 0]);
  f.socket('light', 'body', [0.22, -0.17, 0.15]);
  // the prism floats beside the left forearm, the rod or staff in the right hand
  f.socket('shield', 'armL', [-0.13, -0.42, 0.1]);
  f.socket('hand', 'armR', [0, -0.6, 0.04]);
  return f;
}

/**
 * The Lichtweberin: a pilgrim in bleached linen. A knee-long tunic with a ragged hem and a slit for walking, a gilt
 * sash, a dusk-blue mantle with hood and shoulder cape, bell sleeves with gilt cuffs, trousers and soft boots. The
 * only glow is the little sun at her collar and her lantern.
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  const robe = PAL.weaveRobe;
  const mantle = PAL.weaveMantle;
  // --- mantle first, so its openings can be cut before the linen beneath is added
  // the cloak falls from the shoulders behind her to the calves, gilt band at the hem
  const cloak: Field = (x, y, z) => {
    const fall = 1.45 - Math.min(y, 1.45);
    const mid = -0.17 - fall * 0.12 + x * x * 1.25;
    return Math.max(Math.abs(z - mid) - 0.026, Math.abs(x) - (0.22 + fall * 0.085), 0.3 - y, y - 1.46);
  };
  cloak.bound = [0, 0.88, -0.27, 0.72];
  f.add(cloak, { ...B, color: mantle, blend: 0.03 });
  f.paint(slab([0, 0.345, -0.32], [0.4, 0.045, 0.2], 0), PAL.gilt);
  // a rounded shoulder cape over the cloak and the shoulders
  f.add(ellipsoid([0, 1.38, -0.04], [0.36, 0.155, 0.21]), { ...B, color: mantle, blend: 0.03 });
  // hood with a soft point behind, draped onto the cape
  f.add(ellipsoid([0, 1.66, -0.01], [0.15, 0.17, 0.16]), { ...B, color: mantle, blend: 0.02 });
  f.add(prism([0, 1.74, -0.08], [0, 1.85, -0.21], 0.09, 0.015, 7), { ...B, color: mantle, blend: 0.04 });
  // the cape opens over the breast, the hood around the face
  f.cut(slab([0, 1.3, 0.24], [0.11, 0.2, 0.13], 0.04), { bone: 'body', blend: 0.03 });
  f.cut(ellipsoid([0, 1.64, 0.15], [0.1, 0.13, 0.11]), { bone: 'body', blend: 0.025 });
  // --- the linen: waist, breast, a wimple framing the face
  f.add(prism([0, 0.86, 0], [0, 1.18, 0], 0.135, 0.145, 8), { ...B, color: robe, blend: 0 });
  f.add(prism([0, 1.12, 0], [0, 1.4, 0.01], 0.15, 0.165, 8, Math.PI / 8), { ...B, color: robe, blend: 0.03 });
  f.add(ellipsoid([0, 1.27, 0.07], [0.12, 0.06, 0.065]), { ...B, color: robe, blend: 0.04 });
  f.add(ellipsoid([0, 1.545, 0.05], [0.085, 0.055, 0.075]), { ...B, color: robe, blend: 0.02 });
  // tunic skirt: flares from the sash to the knee, ragged hem, slit in front so the legs can stride
  const skirtCone = cone([0, 0.96, 0], [0, 0.36, 0], 0.16, 0.29);
  const skirt: Field = (x, y, z) => Math.max(skirtCone(x, y, z), 0.4 + 0.045 * zig((Math.atan2(x, z) / Math.PI) * 7) - y);
  skirt.bound = skirtCone.bound;
  f.add(skirt, { ...B, color: robe, blend: 0.02 });
  f.cut(slab([0, 0.5, 0.26], [0.03, 0.2, 0.14], 0.01), { bone: 'body', blend: 0.012 });
  // the gilt sash with its knot and two hanging ends
  f.add(ring([0, 0.97, 0.004], 0.158, 0.028), { ...B, color: PAL.gilt, blend: 0.004 });
  f.add(ellipsoid([-0.08, 0.96, 0.15], [0.045, 0.035, 0.03]), { ...B, color: PAL.gilt, blend: 0.01 });
  f.add(slab([-0.1, 0.8, 0.165], [0.032, 0.15, 0.014], 0.006, [0.12, 0, 0.12]), { ...B, color: PAL.gilt, blend: 0.006 });
  f.add(slab([-0.05, 0.83, 0.17], [0.028, 0.12, 0.014], 0.006, [0.12, 0, -0.08]), { ...B, color: PAL.gilt, blend: 0.006 });
  // the little sun that clasps the cape
  f.add(ball([0, 1.47, 0.13], 0.03), { ...B, color: PAL.sunGold, glow: 0.8, blend: 0 });
  // a narrow face: soft chin, small nose, dark eyes, a fringe of hair under the hood
  const S = { ...B, color: PAL.skin };
  f.add(ellipsoid([0, 1.66, 0.035], [0.078, 0.098, 0.085]), { ...S, blend: 0 });
  f.add(ellipsoid([0, 1.605, 0.06], [0.05, 0.045, 0.055]), { ...S, blend: 0.03 });
  f.add(slab([0, 1.645, 0.118], [0.011, 0.022, 0.014], 0.008, [-0.25, 0, 0]), { ...S, blend: 0.012 });
  for (const s of [-1, 1]) {
    f.cut(ball([0.032 * s, 1.67, 0.112], 0.013), { bone: 'body', blend: 0.008 });
    f.paint(ball([0.032 * s, 1.67, 0.106], 0.016), PAL.hair);
  }
  f.add(slab([0, 1.735, 0.09], [0.075, 0.022, 0.035], 0.012), { ...B, color: PAL.hair, blend: 0.01 });
  // the lantern at her belt: brass base and cap, four posts, an open flame
  f.part('body', box(0.02, 0.16, 0.02), PAL.iron, { pos: [0.22, -0.02, 0.15] });
  f.part('body', box(0.11, 0.022, 0.11), PAL.brass, { pos: [0.22, -0.24, 0.15] });
  f.part('body', spike(0.085, 0.07, 4), PAL.brass, { pos: [0.22, -0.09, 0.15], rot: [0, Math.PI / 4, 0] });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.part('body', box(0.012, 0.12, 0.012), PAL.brass, { pos: [0.22 + dx * 0.045, -0.175, 0.15 + dz * 0.045] });
  f.part('body', sphere(0.042, 5, 3), PAL.flame, { pos: [0.22, -0.175, 0.15], glow: 3 });

  // --- arms: linen sleeves that widen into bell cuffs with a gilt rim, slender hands
  for (const s of [1, -1]) {
    const A = { bone: s > 0 ? 'armR' : 'armL' };
    const x = 0.29 * s;
    f.add(ball([x, 1.44, 0], 0.07), { ...A, color: robe, blend: 0 });
    f.add(prism([x, 1.44, 0], [x, 1.18, 0.01], 0.06, 0.052, 6), { ...A, color: robe, blend: 0.02 });
    f.add(prism([x, 1.2, 0.01], [x, 0.94, 0.03], 0.055, 0.088, 7), { ...A, color: robe, blend: 0.02 });
    f.paint(slab([x, 0.955, 0.03], [0.1, 0.022, 0.1], 0), PAL.gilt);
    f.add(prism([x, 0.98, 0.03], [x, 0.9, 0.035], 0.036, 0.034, 6), { ...A, color: PAL.leather, blend: 0.01 });
    f.add(ellipsoid([x, 0.86, 0.04], [0.032, 0.048, 0.04]), { ...A, color: PAL.skin, blend: 0.015 });
  }

  // --- legs: dark trousers, soft boots folded below the knee
  for (const s of [1, -1]) {
    const L = { bone: s > 0 ? 'legR' : 'legL' };
    const x = 0.1 * s;
    f.add(prism([x, 0.9, 0], [x, 0.46, 0.01], 0.075, 0.06, 6), { ...L, color: PAL.cloth, blend: 0.02 });
    f.add(prism([x, 0.5, 0.01], [x, 0.44, 0.012], 0.07, 0.07, 6), { ...L, color: PAL.leather, blend: 0.01 });
    f.add(prism([x, 0.45, 0.01], [x, 0.07, 0.02], 0.058, 0.06, 6), { ...L, color: PAL.leather, blend: 0.015 });
    f.add(slab([x, 0.05, 0.05], [0.058, 0.05, 0.1], 0.025), { ...L, color: PAL.leather, blend: 0.02 });
  }
}

/** The Lichtweberin: the prism floats at the left arm, rod or staff in the right hand, lantern at the belt. */
export const WEAVER: FigureSpec = {
  skeleton,
  sculpt,
  mesh: { cell: 0.02, min: [-0.5, -0.02, -0.42], max: [0.5, 1.92, 0.36], tol: 0.008 },
  material: { metalness: 0.08, roughness: 0.8 },
  height: 1.85,
  finish: (rig) => (rig.root.scale.x = -1),
};
