import { cone as spikeGeo, cyl, extrude, ico, lathe, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, hash3, prism, ring, slab, type Field, type Vec } from '../sdf';

// The enemies of the sunken sun cathedral (act 2), sculpted. All face +z.

const PALE_EYE = 0xbfd8ff;

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

/** A run of wax from `a` down to `b`, ending in a drop. */
export function drip(f: SculptFigure, bone: string, a: Vec, b: Vec, r: number, color: number = PAL.waxOld): void {
  f.add(cone(a, b, r, r * 0.6), { bone, color, blend: r * 0.8 });
  f.add(ball(b, r * 0.9), { bone, color, blend: r * 0.5 });
}

// ------------------------------------------------------------------------------------------------ Wachsgeweihter

function geweihterSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.95, 0]);
  f.joint('legL', 'root', [-0.14, 0.95, 0]);
  f.joint('legR', 'root', [0.14, 0.95, 0]);
  f.joint('armL', 'body', [-0.34, 0.6, 0.02]);
  f.joint('armR', 'body', [0.34, 0.6, 0.02]);
  f.socket('flame0', 'body', [0, 1.17, 0.02]);
  return f;
}

/**
 * Wachsgeweihter: a templar of the sun order who poured candle wax over himself to keep the light. It kept him: the
 * tabard shows under a crust of wax, the gilt sun on his chest is half drowned, his head is a slumped lump with one
 * ember eye, a wick burns in his crown. He swings a heavy iron candlestick with a wax-swollen head.
 */
function geweihter(f: SculptFigure): void {
  const B = { bone: 'body' };
  const torso = prism([0, 1.08, 0], [0, 1.6, 0.04], 0.25, 0.3, 7, 0.2);
  const skirt = prism([0, 0.68, 0], [0, 1.12, 0], 0.31, 0.24, 7, 0.2);
  const tabard: Field = (x, y, z) => Math.max(skirt(x, y, z), 0.7 + 0.06 * zig(Math.atan2(x, z) * 2.2) - y);
  tabard.bound = skirt.bound;
  f.add(tabard, { ...B, color: PAL.robe, blend: 0 });
  f.add(torso, { ...B, color: PAL.waxShade, blend: 0.05 });
  f.add(ellipsoid([0.1, 1.45, 0.08], [0.22, 0.15, 0.17], [0, 0, -0.3]), { ...B, color: PAL.waxOld, blend: 0.08 });
  // the gilt sun, still warm, half under the wax
  f.add(prism([0, 1.34, 0.25], [0, 1.34, 0.31], 0.1, 0.1, 12), { ...B, color: PAL.gilt, metal: true, glow: 0.25, blend: 0 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [sx, sy] = [Math.sin(a), Math.cos(a)];
    f.spike('body', [sx * 0.095, 1.34 + sy * 0.095, 0.29], [sx * (i % 2 ? 0.16 : 0.2), 1.34 + sy * (i % 2 ? 0.16 : 0.2), 0.285], 0.026, PAL.gilt, { glow: 0.25 });
  }
  f.add(ring([0, 1.6, 0.03], 0.2, 0.036), { ...B, color: PAL.gilt, metal: true, blend: 0.01 });
  drip(f, 'body', [0.12, 1.5, 0.27], [0.08, 1.27, 0.32], 0.03);
  drip(f, 'body', [0.2, 1.55, 0.2], [0.24, 1.2, 0.25], 0.028, PAL.waxShade);
  drip(f, 'body', [-0.17, 1.58, 0.18], [-0.2, 1.3, 0.24], 0.026);
  drip(f, 'body', [-0.05, 1.6, 0.25], [-0.07, 1.42, 0.31], 0.022, PAL.waxShade);
  // the head sunk in wax: a lump slumped to one side, one ember eye, the wick on top
  f.add(ellipsoid([0, 1.81, 0.04], [0.16, 0.19, 0.16]), { ...B, color: PAL.waxOld, blend: 0.06 });
  f.add(ellipsoid([-0.09, 1.72, 0.08], [0.12, 0.11, 0.12]), { ...B, color: PAL.waxShade, blend: 0.05 });
  f.cut(ball([0.06, 1.83, 0.2], 0.026), { bone: 'body', blend: 0.01 });
  f.paint(ball([0.06, 1.83, 0.19], 0.026), PAL.emberLight, 2.2);
  drip(f, 'body', [-0.05, 1.95, 0.14], [-0.08, 1.75, 0.2], 0.025);
  f.part('body', cyl(0.012, 0.012, 0.1, 5), PAL.charcoal, { pos: [0, 1.06, 0.02] });
  f.part('body', spikeGeo(0.03, 0.1, 4), PAL.flame, { pos: [0, 1.15, 0.02], glow: 2.4 });
  for (const s of [1, -1]) {
    const arm = s > 0 ? 'armR' : 'armL';
    const x = 0.34 * s;
    f.add(prism([x, 1.57, 0.02], [x, 1.2, 0.03], 0.085, 0.075, 6), { bone: arm, color: PAL.waxShade, blend: 0.02 });
    f.add(prism([x, 1.21, 0.03], [x, 0.92, 0.05], 0.075, 0.085, 6), { bone: arm, color: PAL.waxOld, blend: 0.03 });
    f.add(slab([x, 0.87, 0.05], [0.055, 0.06, 0.055], 0.02), { bone: arm, color: PAL.waxShade, blend: 0.02 });
    drip(f, arm, [x + 0.05 * s, 1.15, 0.08], [x + 0.06 * s, 0.98, 0.1], 0.022);
    const leg = s > 0 ? 'legR' : 'legL';
    const lx = 0.14 * s;
    f.add(prism([lx, 0.95, 0], [lx, 0.5, 0.01], 0.085, 0.075, 6), { bone: leg, color: PAL.robe, blend: 0 });
    f.add(prism([lx, 0.52, 0.01], [lx, 0.1, 0], 0.075, 0.095, 6), { bone: leg, color: PAL.waxShade, blend: 0.02 });
    f.add(slab([lx, 0.05, 0.05], [0.08, 0.05, 0.13], 0.03), { bone: leg, color: PAL.waxOld, blend: 0.03 });
    drip(f, leg, [lx + 0.04 * s, 0.4, 0.07], [lx + 0.05 * s, 0.2, 0.09], 0.024, PAL.waxOld);
  }
  // the candlestick: an iron shaft forward, a gilt socket, a head of wax with three burnt-down stumps
  const H = { bone: 'armR' };
  f.add(cone([0.34, 0.87, -0.13], [0.34, 0.87, 0.95], 0.03, 0.03), { ...H, color: PAL.iron, metal: true, blend: 0 });
  f.add(prism([0.34, 0.87, 0.92], [0.34, 0.87, 1.04], 0.06, 0.12, 6), { ...H, color: PAL.gilt, metal: true, blend: 0 });
  f.add(ellipsoid([0.34, 0.89, 1.13], [0.17, 0.1, 0.15]), { ...H, color: PAL.waxOld, blend: 0.04 });
  for (let i = 0; i < 3; i++) {
    const [x, top, z] = [0.26 + i * 0.08, 1.1 - (i % 2) * 0.04, 1.1 + (i % 2) * 0.05];
    f.add(prism([x, 0.94, z], [x, top, z], 0.036, 0.033, 6), { ...H, color: PAL.wax, blend: 0.02 });
    f.part('armR', spikeGeo(0.016, 0.05, 4), PAL.ember, { pos: [x - 0.34, top + 0.02 - 1.55, z - 0.02], glow: 1.6 });
  }
  drip(f, 'armR', [0.25, 0.86, 1.06], [0.24, 0.66, 1.05], 0.026);
  drip(f, 'armR', [0.42, 0.88, 1.24], [0.44, 0.7, 1.22], 0.03, PAL.waxShade);
}

export const WACHSGEWEIHTER: FigureSpec = {
  skeleton: geweihterSkeleton,
  sculpt: geweihter,
  mesh: { cell: 0.025, min: [-0.5, -0.02, -0.3], max: [0.56, 2.05, 1.36], tol: 0.008 },
  material: { roughness: 0.72, metalness: 0.05 },
  height: 1.85,
};

// ------------------------------------------------------------------------------------------------ Glasengel

function engelSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.65, 0]);
  f.joint('wingL', 'body', [-0.16, 0.95, -0.12]);
  f.joint('wingR', 'body', [0.16, 0.95, -0.12]);
  f.joint('armL', 'body', [-0.22, 0.9, 0.04]);
  f.joint('armR', 'body', [0.22, 0.9, 0.04]);
  f.socket('hand', 'armR', [0, -0.56, 0.06]);
  return f;
}

/** A gothic lancet: a pane with a pointed top, `w` wide (`foot` at its foot) and `h` tall, centred. */
function lancet(w: number, h: number, foot = w): [number, number][] {
  const out: [number, number][] = [
    [-foot / 2, -h / 2],
    [foot / 2, -h / 2],
  ];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 3);
    out.push([w / 2 - w * (1 - Math.cos(a)), h / 2 - w * 0.9 + Math.sin(a) * w * 0.9]);
  }
  out.push([0, h / 2]);
  for (let i = 4; i >= 0; i--) {
    const a = (i / 4) * (Math.PI / 3);
    out.push([-w / 2 + w * (1 - Math.cos(a)), h / 2 - w * 0.9 + Math.sin(a) * w * 0.9]);
  }
  return out;
}

const GLASS = [PAL.glassBlue, PAL.glassRose, PAL.glassAmber];
/** the darker of the two tones of the robe's panes */
const BLUE_DEEP = 0x2b4790;
const ROSE_DEEP = 0x8c2c44;
/** height of the angel's body joint: its parts are placed relative to it */
const ENGEL_Y = 0.65;

/** A flat pane on face `k` of a six-sided lantern band (flat faces towards ±z), lifted `lift` off the face. */
function facePane(outline: [number, number][], k: number, y0: number, a0: number, y1: number, a1: number, lift: number) {
  const g = extrude(outline, 0.02);
  g.rotateX(Math.atan2(a1 - a0, y1 - y0));
  g.translate(0, (y0 + y1) / 2 - ENGEL_Y, (a0 + a1) / 2 + lift);
  g.rotateY((k * Math.PI) / 3);
  return g;
}

/**
 * A band of the angel's robe: a six-sided lantern of glass from height `y0` (corner radius `r0`) to `y1` (`r1`), each
 * face split into `rows` panes, the faces alternating between two tones; the lead core shows between the panes.
 */
function lantern(f: SculptFigure, y0: number, r0: number, y1: number, r1: number, rows: number, tones: [number, number]): void {
  f.part('body', cyl(r1, r0, y1 - y0, 6), PAL.charcoal, { pos: [0, (y0 + y1) / 2 - ENGEL_Y, 0], rot: [0, Math.PI / 6, 0] });
  const c = Math.cos(Math.PI / 6);
  const len = Math.hypot(y1 - y0, (r1 - r0) * c);
  const lead = 0.024;
  const half = (t: number) => Math.max(0.004, r0 + (r1 - r0) * t - lead * 1.3) / 2;
  for (let k = 0; k < 6; k++)
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows;
      const t1 = (r + 1) / rows;
      const s0 = t0 * len - len / 2 + lead / 2;
      const s1 = t1 * len - len / 2 - lead / 2;
      const outline: [number, number][] = [[-half(t0), s0], [half(t0), s0], [half(t1), s1], [-half(t1), s1]];
      f.part('body', facePane(outline, k, y0, r0 * c, y1, r1 * c, 0.004), tones[k % 2], { glow: 0.25 });
    }
}

/**
 * Glasengel: an angel of stained glass and lead out of a broken window. Its robe is a tapering lantern of panes
 * held by leads, it has no feet and floats; the face is pale porcelain without features but a burning slit, a gilt
 * halo stands behind it, the wings are fans of lancet panes. It throws shards of its own glass. Glass and lead are
 * made, not grown: robe and wings are cut panes; only the porcelain head and the arms are modelled.
 */
function engel(f: SculptFigure): void {
  const B = { bone: 'body' };
  // the robe: blue below, rose above, a lead frame at the waist and the shoulders, an amber window on the chest
  lantern(f, 0.25, 0.02, 0.95, 0.31, 2, [PAL.glassBlue, BLUE_DEEP]);
  lantern(f, 0.95, 0.31, 1.46, 0.24, 2, [PAL.glassRose, ROSE_DEEP]);
  f.part('body', cyl(0.34, 0.34, 0.07, 6), PAL.charcoal, { pos: [0, 0.955 - ENGEL_Y, 0], rot: [0, Math.PI / 6, 0] });
  f.part('body', cyl(0.25, 0.27, 0.05, 6), PAL.charcoal, { pos: [0, 1.46 - ENGEL_Y, 0], rot: [0, Math.PI / 6, 0] });
  const c = Math.cos(Math.PI / 6);
  f.part('body', facePane(lancet(0.1, 0.24), 0, 0.95, 0.31 * c, 1.46, 0.24 * c, 0.016), PAL.glassAmber, { glow: 0.8 });
  // the neck and the porcelain face with its burning slit; the halo behind
  f.add(cone([0, 1.44, 0.01], [0, 1.62, 0.02], 0.055, 0.045), { ...B, color: PAL.marbleVein, blend: 0.02 });
  f.add(ellipsoid([0, 1.74, 0.02], [0.1, 0.135, 0.105]), { ...B, color: PAL.marbleVein, blend: 0.03 });
  f.paint(slab([0, 1.76, 0.12], [0.05, 0.012, 0.05], 0.002), PAL.glassAmber, 2.2);
  f.part('body', torus(0.2, 0.022, 3, 12), PAL.gilt, { pos: [0, 1.1, -0.13], glow: 0.6 });
  // wings: fans of lancet panes, each set in lead
  for (const [joint, s] of [
    ['wingL', -1],
    ['wingR', 1],
  ] as const) {
    // narrow at the root so the panes fan out without overlapping, each a little further back than the one above
    for (let i = 0; i < 5; i++) {
      const a = 0.25 + i * 0.3;
      const l = 0.34 + i * 0.07;
      const d = 0.15 + l / 2;
      const pos: [number, number, number] = [s * Math.sin(a) * d, Math.cos(a) * d - 0.05, -i * 0.012];
      f.part(joint, extrude(lancet(0.13, l, 0.05), 0.016), PAL.charcoal, { pos, rot: [0, 0, -s * a] });
      f.part(joint, extrude(lancet(0.1, l - 0.04, 0.025), 0.024), GLASS[(i + (s > 0 ? 1 : 0)) % 3], { pos, rot: [0, 0, -s * a], glow: 0.3 });
    }
  }
  for (const s of [1, -1]) {
    const arm = s > 0 ? 'armR' : 'armL';
    const x = 0.22 * s;
    f.add(ball([x, 1.5, 0.04], 0.062), { bone: arm, color: PAL.glassRose, glow: 0.22, blend: 0 });
    f.add(prism([x, 1.5, 0.04], [x, 1.15, 0.05], 0.05, 0.042, 6), { bone: arm, color: PAL.glassRose, glow: 0.22, blend: 0.02 });
    f.part(arm, cyl(0.052, 0.052, 0.035, 6), PAL.charcoal, { pos: [0, 1.15 - 0.9 - ENGEL_Y, 0.01] });
    f.add(slab([x, 1.09, 0.06], [0.036, 0.05, 0.026], 0.012), { bone: arm, color: PAL.marbleVein, blend: 0.015 });
  }
  // the shard it throws
  f.part('armR', spikeGeo(0.05, 0.22, 4), PAL.glassAmber, { pos: [0, -0.56, 0.06], rot: [Math.PI, 0, 0], glow: 1.4 });
}

export const GLASENGEL: FigureSpec = {
  skeleton: engelSkeleton,
  sculpt: engel,
  mesh: { cell: 0.02, min: [-0.36, 0.98, -0.2], max: [0.36, 1.92, 0.2], tol: 0.006 },
  material: { roughness: 0.4, metalness: 0.1 },
  height: 1.95,
};

// ------------------------------------------------------------------------------------------------ Glockenträger

function traegerSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.85, 0]);
  f.joint('legL', 'root', [-0.2, 0.85, 0]);
  f.joint('legR', 'root', [0.2, 0.85, 0]);
  f.joint('armL', 'body', [-0.46, 0.78, 0.18]);
  f.joint('armR', 'body', [0.46, 0.78, 0.18]);
  f.joint('bell', 'body', [0, 0.45, 0.62]);
  return f;
}

/**
 * Glockenträger: a stooped bell ringer of the sun order in a torn robe and a deep hood, a hump on his back, two pale
 * eyes in the dark of the hood. He carries a bronze bell with a gilt band in both arms, lifts it and slams it down.
 */
function traeger(f: SculptFigure): void {
  const B = { bone: 'body' };
  const robe = prism([0, 0.45, -0.04], [0, 1.78, 0.26], 0.48, 0.28, 8, 0.2);
  const torn: Field = (x, y, z) => Math.max(robe(x, y, z), 0.47 + 0.09 * zig(Math.atan2(x, z) * 2.5 + hash3(Math.round(Math.atan2(x, z) * 2.5), 0, 0)) - y);
  torn.bound = robe.bound;
  f.add(torn, { ...B, color: PAL.robe, blend: 0 });
  f.add(ellipsoid([0, 1.67, -0.18], [0.4, 0.3, 0.34], [0.3, 0, 0]), { ...B, color: PAL.cloth, blend: 0.1 });
  f.add(prism([0, 0.93, 0.069], [0, 1.03, 0.091], 0.46, 0.452, 8, 0.2), { ...B, color: PAL.linen, blend: 0.008 });
  f.add(cone([0.3, 0.92, 0.36], [0.34, 0.62, 0.44], 0.03, 0.025), { ...B, color: PAL.linen, blend: 0.015 });
  // the hood, pointing forward over a face in shadow
  f.add(prism([0, 1.66, 0.16], [0, 2.02, 0.58], 0.3, 0.02, 7, Math.PI), { ...B, color: PAL.cloth, blend: 0.05 });
  f.cut(ellipsoid([0, 1.74, 0.6], [0.17, 0.17, 0.2], [0.4, 0, 0]), { bone: 'body', blend: 0.02 });
  f.paint(ellipsoid([0, 1.74, 0.52], [0.18, 0.18, 0.18], [0.4, 0, 0]), PAL.void);
  for (const s of [-1, 1]) f.part('body', ico(0.022, 0), PALE_EYE, { pos: [0.06 * s, 0.93, 0.44], glow: 2.6 });
  for (const s of [1, -1]) {
    // arms in wide sleeves, bony hands holding the bell
    const arm = s > 0 ? 'armR' : 'armL';
    const x = 0.46 * s;
    f.add(prism([x, 1.63, 0.18], [x, 1.4, 0.36], 0.12, 0.1, 6), { bone: arm, color: PAL.robe, blend: 0.02 });
    f.add(prism([x, 1.41, 0.35], [x, 1.31, 0.6], 0.1, 0.125, 6), { bone: arm, color: PAL.robe, blend: 0.03 });
    f.add(slab([x * 0.74, 1.29, 0.63], [0.065, 0.07, 0.075], 0.03), { bone: arm, color: PAL.bone, blend: 0.02 });
    // legs: cloth, leather wraps, heavy shoes
    const leg = s > 0 ? 'legR' : 'legL';
    const lx = 0.2 * s;
    f.add(prism([lx, 0.85, 0], [lx, 0.35, 0], 0.13, 0.11, 6), { bone: leg, color: PAL.cloth, blend: 0 });
    f.add(prism([lx, 0.37, 0], [lx, 0.1, 0], 0.11, 0.13, 6), { bone: leg, color: PAL.leather, blend: 0.02 });
    f.add(slab([lx, 0.06, 0.06], [0.11, 0.06, 0.16], 0.04), { bone: leg, color: PAL.leather, blend: 0.03 });
  }
  // the bell: cast, so turned rather than modelled: bronze, wide-mouthed and hollow, a gilt band, a heavy lip, an iron
  // clapper inside and an iron ring on the crown
  const bell: [number, number][] = [[0.001, 0.22], [0.15, 0.2], [0.34, -0.34], [0.47, -0.34], [0.47, -0.27], [0.42, -0.26], [0.28, -0.05], [0.2, 0.41], [0.08, 0.5], [0.001, 0.5]];
  f.part('bell', lathe(bell, 10), PAL.brass);
  f.part('bell', lathe([[0.33, -0.17], [0.39, -0.17], [0.315, -0.04], [0.27, -0.04]], 10), PAL.gilt, { glow: 0.2 });
  f.part('bell', ico(0.085, 0), PAL.iron, { pos: [0, -0.24, 0] });
  f.part('bell', cyl(0.028, 0.028, 0.42, 5), PAL.iron, { pos: [0, 0.0, 0] });
  f.part('bell', torus(0.1, 0.03, 3, 8), PAL.iron, { pos: [0, 0.6, 0] });
}

export const GLOCKENTRAEGER: FigureSpec = {
  skeleton: traegerSkeleton,
  sculpt: traeger,
  mesh: { cell: 0.025, min: [-0.66, -0.02, -0.6], max: [0.66, 2.1, 1.1], tol: 0.008 },
  material: { roughness: 0.75, metalness: 0.2 },
  height: 2.15,
};
