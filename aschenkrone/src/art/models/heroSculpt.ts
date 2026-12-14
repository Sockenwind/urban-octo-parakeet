import { box, cone as spike, sphere } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ellipsoid, hull, prism, ring, slab, type Field, type Vec } from '../sdf';

const CAPE = 0x4a1616;
const TABARD = 0x5a1c18;

/** The colours of a knight's figure: the hero's, or a fallen lantern bearer's (coreSculpt.ts). */
export interface KnightLook {
  plate: number;
  dark: number;
  strap: number;
  eye: number;
  eyeGlow: number;
  tabard: number;
  cape: number;
  brass: number;
  flame: number;
  flameGlow: number;
  /** cape hem: how high it ends and how deep the tatters reach */
  hem: number;
  fray: number;
}

export const HERO_LOOK: KnightLook = {
  plate: PAL.steel,
  dark: PAL.iron,
  strap: PAL.leather,
  eye: PAL.ember,
  eyeGlow: 1.3,
  tabard: TABARD,
  cape: CAPE,
  brass: PAL.brass,
  flame: PAL.flame,
  flameGlow: 3,
  hem: 0.3,
  fray: 0.08,
};

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

export function knightSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.95, 0]);
  f.joint('legL', 'root', [-0.13, 0.95, 0]);
  f.joint('legR', 'root', [0.13, 0.95, 0]);
  f.joint('armL', 'body', [-0.37, 0.56, 0]);
  f.joint('armR', 'body', [0.37, 0.56, 0]);
  f.socket('light', 'body', [0.27, -0.19, 0.2]);
  f.socket('shield', 'armL', [-0.12, -0.45, 0.06]);
  f.socket('hand', 'armR', [0, -0.66, 0.03]);
  return f;
}

/**
 * A gothic knight from faceted plates: keel-shaped breastplate over a narrow waist, a pointed plackart, flaring
 * fauld lames, a hounskull bascinet with a beaked visor, stepped pauldrons (the shield side heavier, with a neck
 * guard), pointed sabatons. The ember glow sits only deep in the visor slit and in the lantern.
 */
export function knight(f: SculptFigure, L: KnightLook): void {
  const B = { bone: 'body' };
  const plate = { metal: true };
  // --- body
  f.add(prism([0, 0.84, 0], [0, 1.04, 0], 0.17, 0.16, 8), { ...B, color: L.dark, blend: 0 });
  for (let i = 0; i < 3; i++) {
    const y = 1.03 - i * 0.055;
    f.add(prism([0, y, 0.005], [0, y - 0.075, 0.012], 0.188 + i * 0.013, 0.212 + i * 0.015, 8, Math.PI / 8), { ...B, ...plate, color: i === 1 ? L.dark : L.plate, blend: 0 });
  }
  f.add(prism([0, 1.0, 0], [0, 1.2, 0.01], 0.155, 0.19, 8, Math.PI / 8), { ...B, ...plate, color: L.dark, blend: 0.015 });
  // breastplate: a keel down the middle, sloped shoulders, narrower towards the waist
  f.add(
    hull([0, 1.33, 0.01], [
      [0.55, 0.05, 0.83, 0.17],
      [-0.55, 0.05, 0.83, 0.17],
      [0, 0.15, -1, 0.15],
      [0.97, -0.26, 0, 0.26],
      [-0.97, -0.26, 0, 0.26],
      [0.5, 0.87, 0, 0.2],
      [-0.5, 0.87, 0, 0.2],
      [0, 1, 0, 0.21],
      [0, -1, 0, 0.2],
    ]),
    { ...B, ...plate, color: L.plate, blend: 0.02 },
  );
  // pointed plackart over the belly
  f.add(
    hull([0, 1.16, 0.07], [
      [0.5, 0, 0.87, 0.125],
      [-0.5, 0, 0.87, 0.125],
      [0, 0, -1, 0.06],
      [1, 0, 0, 0.15],
      [-1, 0, 0, 0.15],
      [0.75, 0.66, 0, 0.11],
      [-0.75, 0.66, 0, 0.11],
      [0, -1, 0, 0.09],
    ]),
    { ...B, ...plate, color: L.dark, blend: 0 },
  );
  f.add(ring([0, 1.0, 0.005], 0.198, 0.024), { ...B, color: L.strap, blend: 0 });
  // gorget, mail collar, hounskull bascinet: skull, crown point leaning back, beaked visor with a slit
  f.add(prism([0, 1.53, 0], [0, 1.64, 0.01], 0.14, 0.1, 6), { ...B, ...plate, color: L.dark, blend: 0.01 });
  f.add(prism([0, 1.7, -0.01], [0, 1.58, -0.01], 0.115, 0.185, 8), { ...B, color: L.dark, blend: 0.02 });
  f.add(prism([0, 1.68, -0.01], [0, 1.9, -0.03], 0.125, 0.112, 7), { ...B, ...plate, color: L.dark, blend: 0.02 });
  f.add(prism([0, 1.88, -0.03], [0, 2.03, -0.11], 0.112, 0.004, 7), { ...B, ...plate, color: L.dark, blend: 0.02 });
  f.add(prism([0, 1.785, 0.02], [0, 1.755, 0.23], 0.11, 0.01, 4, Math.PI / 4), { ...B, ...plate, color: L.plate, blend: 0.01 });
  f.cut(slab([0, 1.79, 0.15], [0.15, 0.019, 0.12], 0.004), { bone: 'body', blend: 0.004 });
  f.add(ellipsoid([0, 1.79, 0.07], [0.08, 0.024, 0.035]), { ...B, color: L.eye, glow: L.eyeGlow, blend: 0 });
  // tabard: a heavy cloth panel with a ragged hem
  const panel = slab([0, 0.8, 0.21], [0.12, 0.2, 0.024], 0.008, [-0.1, 0, 0]);
  const tabard: Field = (x, y, z) => Math.max(panel(x, y, z), 0.63 + 0.05 * zig(x * 11) - y);
  tabard.bound = panel.bound;
  f.add(tabard, { ...B, color: L.tabard, blend: 0.01 });
  // cape: falls from the shoulders, wraps round the back, widens and frays towards the hem
  const cape: Field = (x, y, z) => {
    const fall = 1.6 - Math.min(y, 1.6);
    const mid = -0.2 - fall * 0.13 + x * x * 1.1;
    return Math.max(Math.abs(z - mid) - 0.028, Math.abs(x) - (0.26 + fall * 0.09), L.hem + L.fray * zig(x * 7 + 0.3) - y, y - 1.6);
  };
  cape.bound = [0, 0.95, -0.25, 0.8];
  f.add(cape, { ...B, color: L.cape, blend: 0.03 });
  // belt buckle and the soul lantern
  f.part('body', box(0.08, 0.07, 0.03), L.brass, { pos: [0, 0.05, 0.222] });
  f.part('body', box(0.022, 0.18, 0.022), L.dark, { pos: [0.27, -0.04, 0.13] });
  f.part('body', box(0.12, 0.15, 0.12), L.brass, { pos: [0.27, -0.19, 0.13] });
  f.part('body', spike(0.09, 0.07, 4), L.brass, { pos: [0.27, -0.08, 0.13], rot: [0, Math.PI / 4, 0] });
  f.part('body', sphere(0.05, 5, 3), L.flame, { pos: [0.27, -0.19, 0.13], glow: L.flameGlow });

  // --- arms: stepped pauldrons (the shield side heavier, with a neck guard), elbow spikes, flared gauntlets
  for (const s of [1, -1]) {
    const A = { bone: s > 0 ? 'armR' : 'armL' };
    const x = 0.37 * s;
    const heavy = s < 0 ? 1.15 : 1;
    const out = (d: number, up: number): Vec => [x + s * (0.05 + 0.8 * d), 1.52 + 0.6 * d + up, 0];
    f.add(prism(out(-0.05, 0.05), out(0.11, 0.05), 0.2 * heavy, 0.08, 7), { ...A, ...plate, color: L.plate, blend: 0 });
    f.add(prism(out(0.0, -0.04), out(0.065, -0.07), 0.195 * heavy, 0.16 * heavy, 7), { ...A, ...plate, color: L.dark, blend: 0.008 });
    f.add(prism(out(0.02, -0.115), out(0.075, -0.15), 0.16 * heavy, 0.12 * heavy, 7), { ...A, ...plate, color: L.plate, blend: 0.008 });
    if (s < 0) f.add(hull([x + 0.12, 1.69, 0], [[1, 0.25, 0, 0.012], [-1, -0.25, 0, 0.012], [0, 1, 0, 0.07], [0, -1, 0, 0.07], [0, 0.3, 1, 0.14], [0, 0.3, -1, 0.14]]), { ...A, ...plate, color: L.plate, blend: 0.01 });
    f.add(prism([x, 1.47, 0], [x, 1.22, 0], 0.068, 0.06, 6), { ...A, color: L.dark, blend: 0.02 });
    f.add(prism([x, 1.235, -0.005], [x, 1.145, -0.005], 0.078, 0.07, 6), { ...A, ...plate, color: L.plate, blend: 0 });
    f.add(prism([x, 1.19, -0.02], [x + 0.05 * s, 1.2, -0.13], 0.06, 0.006, 4), { ...A, ...plate, color: L.plate, blend: 0.015 });
    f.add(prism([x, 1.15, 0], [x, 0.96, 0.02], 0.064, 0.054, 6), { ...A, ...plate, color: L.plate, blend: 0.015 });
    f.add(prism([x, 0.985, 0.015], [x, 0.915, 0.03], 0.058, 0.088, 6), { ...A, ...plate, color: L.dark, blend: 0.01 });
    f.add(slab([x, 0.85, 0.035], [0.055, 0.07, 0.066], 0.02), { ...A, ...plate, color: L.dark, blend: 0.015 });
  }

  // --- legs: tassets, faceted thighs, knee cops with a spike, greaves, pointed sabatons
  for (const s of [1, -1]) {
    const G = { bone: s > 0 ? 'legR' : 'legL' };
    const x = 0.13 * s;
    f.add(slab([x * 1.12, 0.835, 0.085], [0.1, 0.075, 0.02], 0.008, [0.3, 0, 0.12 * s]), { ...G, ...plate, color: L.plate, blend: 0 });
    f.add(prism([x, 0.93, 0], [x, 0.57, 0.01], 0.092, 0.07, 6), { ...G, ...plate, color: L.plate, blend: 0.02 });
    f.add(prism([x, 0.565, 0.02], [x, 0.48, 0.03], 0.078, 0.078, 6), { ...G, ...plate, color: L.plate, blend: 0 });
    f.add(prism([x, 0.525, 0.05], [x, 0.52, 0.15], 0.05, 0.005, 4, Math.PI / 4), { ...G, ...plate, color: L.plate, blend: 0.01 });
    f.add(prism([x, 0.49, 0.01], [x, 0.13, 0], 0.068, 0.054, 6), { ...G, ...plate, color: L.dark, blend: 0.015 });
    f.add(slab([x, 0.06, 0.03], [0.068, 0.06, 0.11], 0.02), { ...G, ...plate, color: L.dark, blend: 0.02 });
    f.add(prism([x, 0.045, 0.1], [x, 0.022, 0.28], 0.058, 0.004, 4, Math.PI / 4), { ...G, ...plate, color: L.dark, blend: 0.02 });
  }
}

/** The Aschenritter: shield socket on the left arm, weapon in the right hand, lantern at the belt. */
export const HERO: FigureSpec = {
  skeleton: knightSkeleton,
  sculpt: (f) => knight(f, HERO_LOOK),
  mesh: { cell: 0.02, min: [-0.66, -0.02, -0.5], max: [0.66, 2.06, 0.42], tol: 0.008 },
  material: { metalness: 0.35, roughness: 0.6 },
  height: 1.95,
  finish: (rig) => (rig.root.scale.x = -1),
};
