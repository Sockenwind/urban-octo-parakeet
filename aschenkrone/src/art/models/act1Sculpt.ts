import { ico } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, ellipsoid, prism, slab, union, type Vec } from '../sdf';

// The small enemies of the mine (act 1), sculpted. All face +z; joints and sockets as the animation expects them.

const CRUST = 0x3b302a;
const CRUST_DARK = 0x2d2520;
const CLAW = 0x3a2a20;
const SHADE = 0x1a1024;
const SHADE_LIGHT = 0x2c1a40;
const EYE = 0xb07cff;

/**
 * Aschling: a hunched imp of cinders. A crust of charcoal plates split by glowing cracks, a low wedge head with an ember
 * maw, swept horns, long arms with hooked claws, bent legs. In the dark only the cracks and the maw are left.
 */
function aschlingSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.55, 0]);
  f.joint('legL', 'root', [-0.1, 0.55, 0]);
  f.joint('legR', 'root', [0.1, 0.55, 0]);
  f.joint('armL', 'body', [-0.2, 0.3, 0.1]);
  f.joint('armR', 'body', [0.2, 0.3, 0.1]);
  return f;
}

function aschling(f: SculptFigure): void {
  const B = { bone: 'body' };
  // hunched torso: a faceted barrel leaning forward over a narrow pelvis, a hump of crust on the back
  const chest = prism([0, 0.6, -0.03], [0, 0.92, 0.13], 0.12, 0.165, 6, 0.3);
  const hump = ellipsoid([0, 0.84, -0.03], [0.16, 0.14, 0.12], [0.5, 0, 0]);
  f.add(prism([0, 0.5, 0], [0, 0.64, -0.01], 0.11, 0.12, 6, 0.3), { ...B, color: CRUST_DARK, blend: 0 });
  f.add(chest, { ...B, color: CRUST, blend: 0.04 });
  f.add(hump, { ...B, color: CRUST, blend: 0.06 });
  // spine ridge: crust spikes down the back
  for (let i = 0; i < 4; i++) {
    const y = 0.94 - i * 0.085;
    const z = -0.03 - i * 0.03;
    f.add(prism([0, y, z + 0.06], [0, y + 0.03, z - 0.08], 0.045 - i * 0.006, 0.004, 4, Math.PI / 4), { ...B, color: CRUST_DARK, blend: 0.015 });
  }
  // head: a low wedge thrust forward, heavy brow, open jaw
  f.add(prism([0, 0.95, 0.13], [0, 0.97, 0.37], 0.095, 0.055, 5, Math.PI), { ...B, color: CRUST, blend: 0.03 });
  f.add(slab([0, 1.0, 0.3], [0.1, 0.022, 0.045], 0.01, [-0.35, 0, 0]), { ...B, color: CRUST_DARK, blend: 0.015 });
  f.add(prism([0, 0.9, 0.17], [0, 0.88, 0.35], 0.07, 0.04, 5, Math.PI), { ...B, color: CRUST_DARK, blend: 0.02 });
  f.cut(slab([0, 0.925, 0.35], [0.06, 0.016, 0.07], 0.008, [0.1, 0, 0]), { bone: 'body', blend: 0.01 });
  f.paint(ellipsoid([0, 0.925, 0.32], [0.065, 0.035, 0.09]), PAL.ember, 1.4);
  // eyes: two embers under the brow
  for (const s of [-1, 1]) {
    f.cut(ball([0.045 * s, 0.975, 0.335], 0.02), { bone: 'body', blend: 0.006 });
    f.paint(ball([0.045 * s, 0.975, 0.335], 0.022), PAL.emberLight, 2.2);
    f.spike('body', [0.06 * s, 1.0, 0.2], [0.15 * s, 1.1, 0.04], 0.03, CRUST_DARK, { sides: 5 });
  }
  // the cracks the fire shows through
  const torso = union(chest, hump);
  f.seam('body', torso, [[0.06, 0.88, 0.4], [0.02, 0.79, 0.4], [0.07, 0.71, 0.4], [0.03, 0.62, 0.4]], [0, 0, -1], 0.013, PAL.ember, 1.2);
  f.seam('body', torso, [[-0.1, 0.84, 0.4], [-0.05, 0.76, 0.4], [-0.09, 0.68, 0.4]], [0, 0, -1], 0.012, PAL.emberLight, 1.1);
  f.seam('body', torso, [[-0.14, 0.9, -0.4], [-0.04, 0.84, -0.4], [0.05, 0.88, -0.4], [0.15, 0.8, -0.4]], [0, 0, 1], 0.013, PAL.ember, 1.0);

  for (const s of [1, -1]) {
    // arms: crusted shoulder, thin long limbs, a hand of three hooked claws; a crack runs down the forearm
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.2 * s;
    f.add(ellipsoid([x, 0.86, 0.08], [0.075, 0.06, 0.07], [0, 0, 0.4 * s]), { ...A, color: CRUST, blend: 0.02 });
    const upper = prism([x, 0.85, 0.1], [x + 0.04 * s, 0.62, 0.13], 0.048, 0.04, 5);
    const fore = prism([x + 0.04 * s, 0.62, 0.13], [x + 0.05 * s, 0.4, 0.19], 0.044, 0.034, 5);
    f.add(upper, { ...A, color: CRUST, blend: 0.015 });
    f.add(ball([x + 0.04 * s, 0.62, 0.13], 0.045), { ...A, color: CRUST_DARK, blend: 0.015 });
    f.add(fore, { ...A, color: CRUST, blend: 0.015 });
    f.add(ellipsoid([x + 0.05 * s, 0.37, 0.2], [0.045, 0.045, 0.04]), { ...A, color: CRUST_DARK, blend: 0.02 });
    f.seam(arm, fore, [[x + 0.04 * s, 0.6, 0.4], [x + 0.06 * s, 0.5, 0.4], [x + 0.04 * s, 0.42, 0.4]], [0, 0, -1], 0.011, PAL.ember, 1.1);
    for (const dx of [-0.028, 0, 0.028]) {
      const b: Vec = [x + 0.05 * s + dx, 0.35, 0.22];
      f.spike(arm, b, [b[0] + dx * 0.3, 0.24, 0.3], 0.016, CLAW);
    }
    // legs: thigh forward, shin back, a long clawed foot
    const leg = s > 0 ? 'legR' : 'legL';
    const L = { bone: leg };
    const lx = 0.1 * s;
    f.add(prism([lx, 0.56, 0], [lx + 0.03 * s, 0.35, 0.09], 0.065, 0.048, 5), { ...L, color: CRUST, blend: 0.015 });
    f.add(ball([lx + 0.03 * s, 0.35, 0.09], 0.048), { ...L, color: CRUST_DARK, blend: 0.015 });
    f.add(prism([lx + 0.03 * s, 0.35, 0.09], [lx + 0.02 * s, 0.11, -0.03], 0.044, 0.034, 5), { ...L, color: CRUST, blend: 0.015 });
    f.add(prism([lx + 0.02 * s, 0.1, -0.05], [lx + 0.02 * s, 0.035, 0.11], 0.04, 0.028, 4, Math.PI / 4), { ...L, color: CRUST_DARK, blend: 0.02 });
    for (const dx of [-0.025, 0.025]) f.spike(leg, [lx + 0.02 * s + dx, 0.03, 0.1], [lx + 0.02 * s + dx * 1.4, 0.015, 0.19], 0.016, CLAW);
  }
}

export const ASCHLING: FigureSpec = {
  skeleton: aschlingSkeleton,
  sculpt: aschling,
  mesh: { cell: 0.02, min: [-0.4, -0.02, -0.3], max: [0.4, 1.2, 0.46], tol: 0.006 },
  material: { roughness: 0.9, metalness: 0 },
  height: 1.1,
};

/**
 * Schattenbrut: a hunched wraith of smoke that drags itself along on its arms. The body frays downwards into three
 * trailing tendrils, smoke curls up from the shoulders, violet veins run over the chest and a cluster of small eyes
 * stares out of the hollow under the hood. Half see-through.
 */
function schattenbrutSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.55, 0]);
  f.joint('armL', 'body', [-0.22, 0.38, 0.05]);
  f.joint('armR', 'body', [0.22, 0.38, 0.05]);
  return f;
}

/** Eyes in the hood: [x, y, size]. */
const EYES: [number, number, number][] = [
  [-0.035, 1.105, 0.02],
  [0.04, 1.1, 0.017],
  [0.0, 1.065, 0.014],
  [-0.06, 1.06, 0.012],
  [0.065, 1.055, 0.013],
  [0.02, 1.135, 0.011],
];

function schattenbrut(f: SculptFigure): void {
  const B = { bone: 'body' };
  const torso = ellipsoid([0, 0.84, 0], [0.2, 0.23, 0.16], [0.3, 0, 0]);
  f.add(torso, { ...B, color: SHADE, blend: 0 });
  f.add(ellipsoid([0, 0.98, 0.02], [0.27, 0.08, 0.15], [0.2, 0, 0]), { ...B, color: SHADE, blend: 0.08 });
  // the body frays into tendrils of smoke
  f.add(prism([0.0, 0.72, -0.02], [0.08, 0.12, -0.1], 0.1, 0.012, 5, 0.3), { ...B, color: SHADE, blend: 0.06 });
  f.add(prism([-0.06, 0.7, 0.0], [-0.14, 0.22, -0.04], 0.08, 0.01, 5), { ...B, color: SHADE_LIGHT, blend: 0.05 });
  f.add(prism([0.02, 0.72, -0.06], [0.0, 0.28, -0.26], 0.08, 0.01, 5, 0.6), { ...B, color: SHADE_LIGHT, blend: 0.05 });
  // smoke curling up from the shoulders, the hood swept back
  for (const s of [-1, 1]) f.add(prism([0.15 * s, 1.0, -0.04], [0.26 * s, 1.24, -0.2], 0.045, 0.006, 5), { ...B, color: SHADE_LIGHT, blend: 0.04 });
  f.add(ellipsoid([0, 1.1, 0.08], [0.13, 0.12, 0.14], [-0.2, 0, 0]), { ...B, color: SHADE, blend: 0.05 });
  f.add(prism([0, 1.14, 0.02], [0, 1.3, -0.16], 0.1, 0.006, 5, Math.PI), { ...B, color: SHADE, blend: 0.05 });
  f.cut(ellipsoid([0, 1.08, 0.21], [0.095, 0.09, 0.08]), { bone: 'body', blend: 0.02 });
  f.paint(ellipsoid([0, 1.08, 0.19], [0.1, 0.095, 0.08]), PAL.void);
  for (const [x, y, r] of EYES) f.part('body', ico(r, 0), EYE, { pos: [x, y - 0.55, 0.155], glow: 2.6 });
  // violet veins over the chest and back
  f.seam('body', torso, [[0.0, 1.0, 0.4], [0.05, 0.9, 0.4], [0.02, 0.8, 0.4], [0.07, 0.7, 0.4]], [0, 0, -1], 0.009, PAL.shadowMagic, 0.9);
  f.seam('body', torso, [[-0.08, 0.95, 0.4], [-0.05, 0.85, 0.4], [-0.1, 0.76, 0.4]], [0, 0, -1], 0.008, PAL.shadowMagic, 0.8);
  f.seam('body', torso, [[-0.1, 0.95, -0.4], [0.0, 0.86, -0.4], [0.1, 0.92, -0.4]], [0, 0, 1], 0.009, PAL.shadowMagic, 0.7);
  for (const s of [1, -1]) {
    // long thin arms, the hands a fan of glowing talons
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.22 * s;
    f.add(prism([x, 0.95, 0.04], [x + 0.03 * s, 0.68, 0.12], 0.045, 0.03, 5), { ...A, color: SHADE, blend: 0.02 });
    f.add(prism([x + 0.03 * s, 0.68, 0.12], [x + 0.04 * s, 0.45, 0.2], 0.032, 0.022, 5), { ...A, color: SHADE_LIGHT, blend: 0.02 });
    for (const dx of [-0.03, 0, 0.03]) f.spike(arm, [x + 0.04 * s + dx * 0.5, 0.45, 0.2], [x + 0.04 * s + dx * 1.3, 0.28, 0.3], 0.014, PAL.shadowMagic, { glow: 1.1 });
  }
}

export const SCHATTENBRUT: FigureSpec = {
  skeleton: schattenbrutSkeleton,
  sculpt: schattenbrut,
  mesh: { cell: 0.02, min: [-0.45, 0.05, -0.35], max: [0.45, 1.35, 0.4], tol: 0.006 },
  material: { roughness: 1, metalness: 0, transparent: true, opacity: 0.88 },
  height: 1.2,
};
