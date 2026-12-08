import { box, cone as spikeGeo, cyl, ico, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, prism, slab, type Field, type Vec } from '../sdf';

// The people of the settlement, sculpted. All face +z. Joints as the settlement's animation expects them (body, head,
// both arms) plus `legs` on the ground, which stays put while the body sways.

/** Joints of a settlement figure: hip height, shoulder height and spread above the hip, neck above the hip. */
function skeleton(hip: number, shoulderY: number, shoulderX: number, neck: number): SculptFigure {
  const f = new SculptFigure();
  f.joint('legs', 'root', [0, 0, 0]);
  f.joint('body', 'root', [0, hip, 0]);
  f.joint('head', 'body', [0, neck, 0]);
  f.joint('armL', 'body', [-shoulderX, shoulderY, 0]);
  f.joint('armR', 'body', [shoulderX, shoulderY, 0]);
  return f;
}

/** A face on the head joint: skull, jaw, brow, nose, dark eyes; `c` is the centre of the skull, `r` its height. */
function face(f: SculptFigure, c: Vec, r: number, skin: number = PAL.skin): void {
  const H = { bone: 'head', color: skin };
  const [x, y, z] = c;
  f.add(ellipsoid(c, [r * 0.86, r, r * 0.92]), { ...H, blend: 0 });
  f.add(ellipsoid([x, y - r * 0.42, z + r * 0.2], [r * 0.6, r * 0.46, r * 0.62]), { ...H, blend: 0.04 });
  f.add(slab([x, y + r * 0.2, z + r * 0.78], [r * 0.56, r * 0.1, r * 0.14], r * 0.06), { ...H, blend: 0.025 });
  f.add(slab([x, y - r * 0.12, z + r * 0.92], [r * 0.12, r * 0.24, r * 0.16], r * 0.08, [-0.25, 0, 0]), { ...H, blend: 0.02 });
  for (const s of [-1, 1]) {
    f.cut(ball([x + s * r * 0.36, y + r * 0.04, z + r * 0.92], r * 0.15), { bone: 'head', blend: 0.012 });
    f.paint(ball([x + s * r * 0.36, y + r * 0.04, z + r * 0.86], r * 0.17), PAL.hair);
  }
}

/**
 * An arm hanging from its shoulder at (`x`, `y`): upper arm and forearm as faceted sleeves, a hand. `thick` is the
 * sleeve's width; with `bare` the sleeve is skin and only a cuff of `sleeve` colour stays at the shoulder.
 */
function arm(f: SculptFigure, s: number, x: number, y: number, len: number, thick: number, sleeve: number, hand: number = PAL.skin): void {
  const bone = s > 0 ? 'armR' : 'armL';
  const A = { bone, color: sleeve };
  f.add(ball([x, y, 0], thick * 0.56), { ...A, blend: 0 });
  f.add(prism([x, y, 0], [x, y - len * 0.5, 0.01], thick * 0.5, thick * 0.44, 6), { ...A, blend: 0.02 });
  f.add(prism([x, y - len * 0.47, 0.01], [x, y - len * 0.9, 0.03], thick * 0.45, thick * 0.4, 6), { ...A, blend: 0.02 });
  f.add(ellipsoid([x, y - len - 0.01, 0.035], [thick * 0.36, thick * 0.48, thick * 0.42]), { bone, color: hand, blend: 0.02 });
}

/** Two legs in trousers and boots, on the ground joint. */
function legs(f: SculptFigure, hip: number, spread: number, w: number, trousers: number, boots: number): void {
  for (const s of [-1, 1]) {
    const x = spread * s;
    const L = { bone: 'legs' };
    f.add(prism([x, hip, 0], [x, 0.42, 0.01], w, w * 0.85, 6), { ...L, color: trousers, blend: 0.02 });
    f.add(prism([x, 0.44, 0.01], [x, 0.06, 0.02], w * 0.95, w, 6), { ...L, color: boots, blend: 0.02 });
    f.add(slab([x, 0.05, 0.08], [w * 0.9, 0.05, w * 1.5], 0.03), { ...L, color: boots, blend: 0.03 });
  }
}

const MAT = { roughness: 0.82, metalness: 0.08 };
const BOUNDS = { min: [-0.5, -0.02, -0.34] as Vec, max: [0.5, 2.1, 0.48] as Vec };

// ------------------------------------------------------------------------------------------------ Mutter Hedda

/** Mutter Hedda: stout trader in a long skirt, apron and shawl, a headscarf, keys and a purse at her belt. */
function hedda(f: SculptFigure): void {
  const B = { bone: 'body' };
  f.add(prism([0, 0, 0], [0, 0.86, 0], 0.4, 0.27, 8), { bone: 'legs', color: PAL.wine, blend: 0 });
  for (const s of [-1, 1]) f.add(slab([0.1 * s, 0.035, 0.37], [0.05, 0.035, 0.07], 0.02), { bone: 'legs', color: PAL.leather, blend: 0.01 });
  f.add(slab([0, 0.5, 0.345], [0.15, 0.32, 0.02], 0.008, [-0.15, 0, 0]), { bone: 'legs', color: PAL.linen, blend: 0.008 });
  // bodice, bosom, the belt with keys and purse, the shawl over the shoulders
  f.add(prism([0, 0.8, 0], [0, 1.34, 0], 0.26, 0.24, 8), { ...B, color: PAL.moss, blend: 0 });
  f.add(ellipsoid([0, 1.13, 0.08], [0.25, 0.17, 0.19]), { ...B, color: PAL.moss, blend: 0.06 });
  f.add(prism([0, 0.8, 0], [0, 0.88, 0], 0.3, 0.3, 8), { ...B, color: PAL.leather, blend: 0.006 });
  f.part('body', torus(0.06, 0.014, 3, 6), PAL.brass, { pos: [0.2, -0.1, 0.24], rot: [0.3, 0.6, 0] });
  f.part('body', box(0.012, 0.07, 0.01), PAL.brass, { pos: [0.21, -0.17, 0.25] });
  f.add(slab([-0.2, 0.72, 0.2], [0.06, 0.07, 0.04], 0.025), { ...B, color: PAL.leather, blend: 0.01 });
  f.add(prism([0, 1.2, 0], [0, 1.42, 0.0], 0.33, 0.15, 8), { ...B, color: PAL.slate, blend: 0.02 });
  f.add(ball([0, 1.27, 0.29], 0.045), { ...B, color: PAL.slate, blend: 0.015 });
  // the head under a headscarf that leaves the face free and falls behind the neck
  face(f, [0, 1.58, 0.01], 0.14);
  const scarf = ellipsoid([0, 1.61, -0.025], [0.155, 0.165, 0.165]);
  const open = slab([0, 1.5, 0.16], [0.105, 0.14, 0.12], 0.03);
  const kerchief: Field = (x, y, z) => Math.max(scarf(x, y, z), -open(x, y, z));
  kerchief.bound = scarf.bound;
  f.add(kerchief, { bone: 'head', color: PAL.wine, blend: 0 });
  f.add(cone([0, 1.53, -0.12], [0, 1.37, -0.15], 0.1, 0.13), { bone: 'head', color: PAL.wine, blend: 0.03 });
  for (const s of [-1, 1]) arm(f, s, 0.27 * s, 1.32, 0.58, 0.13, PAL.moss);
}

// ------------------------------------------------------------------------------------------------ Brann

/** Brann, the smith: broad shoulders, bare arms with leather bracers, a leather apron, a braid, the heavy hammer. */
function brann(f: SculptFigure): void {
  const B = { bone: 'body' };
  legs(f, 0.95, 0.13, 0.1, PAL.slate, PAL.charcoal);
  f.add(prism([0, 0.9, 0], [0, 1.6, 0.02], 0.24, 0.29, 7), { ...B, color: PAL.linen, blend: 0 });
  f.add(ellipsoid([0, 1.42, 0.04], [0.32, 0.2, 0.22]), { ...B, color: PAL.linen, blend: 0.08 });
  for (const s of [-1, 1]) f.add(ellipsoid([0.25 * s, 1.52, 0], [0.15, 0.11, 0.14]), { ...B, color: PAL.linen, blend: 0.05 });
  f.add(prism([0, 0.92, 0], [0, 1.0, 0], 0.3, 0.3, 7), { ...B, color: PAL.leather, blend: 0.006 });
  const sheet = slab([0, 1.08, 0.28], [0.28, 0.43, 0.022], 0.01);
  const apron: Field = (x, y, z) => Math.max(sheet(x, y, z), Math.abs(x) - 0.15 - (1.5 - y) * 0.16);
  apron.bound = sheet.bound;
  f.add(apron, { ...B, color: PAL.leather, blend: 0.01 });
  for (const s of [-1, 1]) f.add(cone([0.19 * s, 1.49, 0.27], [0.09 * s, 1.66, 0.08], 0.028, 0.028), { ...B, color: PAL.leather, blend: 0.01 });
  // the head: hair tied back in a braid
  face(f, [0, 1.81, 0.01], 0.15);
  const hair = ellipsoid([0, 1.85, -0.035], [0.15, 0.14, 0.155]);
  const brow = slab([0, 1.74, 0.16], [0.13, 0.12, 0.13], 0.03);
  const cut: Field = (x, y, z) => Math.max(hair(x, y, z), -brow(x, y, z));
  cut.bound = hair.bound;
  f.add(cut, { bone: 'head', color: PAL.hair, blend: 0 });
  f.add(cone([0, 1.8, -0.16], [0, 1.52, -0.21], 0.05, 0.03), { bone: 'head', color: PAL.hair, blend: 0.02 });
  for (const s of [1, -1]) {
    const x = 0.36 * s;
    arm(f, s, x, 1.55, 0.62, 0.16, PAL.skin);
    f.add(ellipsoid([x, 1.55, 0], [0.12, 0.08, 0.11]), { bone: s > 0 ? 'armR' : 'armL', color: PAL.linen, blend: 0.03 });
    f.add(prism([x, 1.13, 0.02], [x, 0.97, 0.03], 0.095, 0.09, 6), { bone: s > 0 ? 'armR' : 'armL', color: PAL.leather, blend: 0.006 });
  }
  // the hammer: handle forward out of the fist, the head at its end
  f.part('armR', cyl(0.024, 0.026, 0.55, 5), PAL.woodLight, { pos: [0, -0.64, 0.24], rot: [Math.PI / 2, 0, 0] });
  f.part('armR', box(0.13, 0.24, 0.13), PAL.iron, { pos: [0, -0.64, 0.5] });
}

// ------------------------------------------------------------------------------------------------ Oswin

/** Oswin, the lamp-maker: thin and a bit hunched, a long coat, a cap, brass goggles, a lit lantern in hand. */
function oswin(f: SculptFigure): void {
  const B = { bone: 'body' };
  f.add(prism([0, 0, 0], [0, 0.94, 0], 0.29, 0.22, 7), { bone: 'legs', color: PAL.slate, blend: 0 });
  for (const s of [-1, 1]) f.add(slab([0.09 * s, 0.04, 0.27], [0.055, 0.04, 0.08], 0.02), { bone: 'legs', color: PAL.leather, blend: 0.01 });
  f.add(prism([0, 0.86, 0], [0, 1.4, 0.03], 0.21, 0.22, 7), { ...B, color: PAL.slate, blend: 0 });
  f.add(ellipsoid([0, 1.3, -0.08], [0.22, 0.17, 0.17]), { ...B, color: PAL.slate, blend: 0.06 });
  f.add(slab([0, 1.08, 0.23], [0.16, 0.24, 0.022], 0.01, [0.06, 0, 0]), { ...B, color: PAL.leather, blend: 0.01 });
  f.part('body', box(0.07, 0.07, 0.04), PAL.brass, { pos: [0.08, 0.3, 0.26] });
  f.add(prism([0, 1.36, 0.0], [0, 1.47, 0.02], 0.22, 0.13, 7), { ...B, color: PAL.cloth, blend: 0.015 });
  // the head: a cap, goggles pushed up on the brow with the glow of the workshop in their lenses, a pale goatee
  face(f, [0, 1.64, 0.02], 0.14);
  const top = ellipsoid([0, 1.7, 0.0], [0.15, 0.1, 0.16]);
  const cap: Field = (x, y, z) => Math.max(top(x, y, z), 1.69 - y);
  cap.bound = top.bound;
  f.add(cap, { bone: 'head', color: PAL.cloth, blend: 0 });
  f.add(slab([0, 1.535, 0.105], [0.03, 0.045, 0.03], 0.015, [0.3, 0, 0]), { bone: 'head', color: PAL.linen, blend: 0.02 });
  f.part('head', torus(0.142, 0.012, 3, 12), PAL.leather, { pos: [0, 0.13, 0.01], rot: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    f.part('head', torus(0.04, 0.013, 3, 8), PAL.brass, { pos: [0.06 * s, 0.13, 0.155] });
    f.part('head', ico(0.032, 0), PAL.emberLight, { pos: [0.06 * s, 0.13, 0.15], glow: 0.2 });
  }
  for (const s of [-1, 1]) arm(f, s, 0.25 * s, 1.4, 0.55, 0.11, PAL.slate);
  // the lantern: a hook, a brass cage of four posts under a pointed roof, the flame inside
  f.part('armR', cyl(0.008, 0.008, 0.12, 4), PAL.iron, { pos: [0, -0.66, 0.05] });
  f.part('armR', spikeGeo(0.1, 0.07, 4), PAL.brass, { pos: [0, -0.7, 0.05], rot: [0, Math.PI / 4, 0] });
  f.part('armR', box(0.15, 0.02, 0.15), PAL.brass, { pos: [0, -0.9, 0.05] });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.part('armR', box(0.02, 0.17, 0.02), PAL.brass, { pos: [dx * 0.065, -0.81, 0.05 + dz * 0.065] });
  f.part('armR', ico(0.045, 0), PAL.flame, { pos: [0, -0.8, 0.05], glow: 3 });
}

// ------------------------------------------------------------------------------------------------ Chronistin

/** The Chronicler: tall, a hooded robe with a pale sash, a heavy book in the left arm, a quill in the right. */
function chronistin(f: SculptFigure): void {
  const B = { bone: 'body' };
  f.add(prism([0, 0, 0], [0, 1.0, 0], 0.37, 0.24, 8), { bone: 'legs', color: PAL.robe, blend: 0 });
  f.add(prism([0, 0.9, 0], [0, 1.5, 0.02], 0.23, 0.22, 8), { ...B, color: PAL.robe, blend: 0 });
  for (const s of [-1, 1]) f.add(ellipsoid([0.2 * s, 1.47, 0], [0.12, 0.09, 0.13]), { ...B, color: PAL.robe, blend: 0.05 });
  // the sash: a raised band from the right shoulder to the left hip
  const torso = prism([0, 0.9, 0], [0, 1.5, 0.02], 0.26, 0.25, 8);
  const sash: Field = (x, y, z) => Math.max(torso(x, y, z), Math.abs((y - 1.2) * 0.8 - x * 0.6) - 0.042);
  sash.bound = torso.bound;
  f.add(sash, { ...B, color: PAL.linen, blend: 0.01 });
  f.add(slab([-0.2, 0.92, 0.19], [0.06, 0.07, 0.03], 0.012), { ...B, color: PAL.brass, metal: true, blend: 0.01 });
  // the head deep in a pointed hood (the face comes after the hood is hollowed, so the hollow leaves it whole)
  f.add(ellipsoid([0, 1.77, 0.0], [0.19, 0.23, 0.215]), { bone: 'head', color: PAL.robe, blend: 0 });
  f.add(prism([0, 1.86, -0.06], [0, 2.08, -0.2], 0.13, 0.02, 7), { bone: 'head', color: PAL.robe, blend: 0.05 });
  f.add(cone([0, 1.6, -0.02], [0, 1.47, -0.03], 0.17, 0.24), { bone: 'head', color: PAL.robe, blend: 0.04 });
  f.cut(ellipsoid([0, 1.72, 0.21], [0.115, 0.16, 0.13]), { bone: 'head', blend: 0.03 });
  face(f, [0, 1.75, 0.04], 0.125);
  for (const s of [-1, 1]) {
    const bone = s > 0 ? 'armR' : 'armL';
    const x = 0.26 * s;
    arm(f, s, x, 1.51, 0.6, 0.13, PAL.robe);
    f.add(prism([x, 1.12, 0.03], [x, 0.9, 0.05], 0.075, 0.1, 6), { bone, color: PAL.robe, blend: 0.02 });
  }
  // the book on the left forearm, the quill in the right hand
  f.part('armL', box(0.34, 0.07, 0.26), PAL.blood, { pos: [0.08, -0.6, 0.16], rot: [0.5, 0, 0] });
  f.part('armL', box(0.32, 0.06, 0.22), PAL.linen, { pos: [0.08, -0.555, 0.18], rot: [0.5, 0, 0] });
  f.spike('armR', [0.26, 0.9, 0.06], [0.26, 0.96, 0.32], 0.018, PAL.salt);
}

const spec = (skel: () => SculptFigure, sculpt: (f: SculptFigure) => void, height: number): FigureSpec => ({
  skeleton: skel,
  sculpt,
  mesh: { cell: 0.02, ...BOUNDS, tol: 0.008 },
  material: MAT,
  height,
});

export const HEDDA = spec(() => skeleton(0.82, 0.5, 0.27, 0.66), hedda, 1.65);
export const BRANN = spec(() => skeleton(0.95, 0.6, 0.36, 0.76).socket('tool', 'armR', [0, -0.7, 0.5]), brann, 1.9);
export const OSWIN = spec(() => skeleton(0.9, 0.5, 0.25, 0.64).socket('tool', 'armR', [0, -0.8, 0.05]), oswin, 1.7);
export const CHRONISTIN = spec(() => skeleton(0.95, 0.56, 0.26, 0.72), chronistin, 1.9);
