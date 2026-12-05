import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, dodeca, lathe, sphere, torus, type Rig } from '../kit';
import { PAL } from '../palette';

// The enemies of the sunken sun cathedral (act 2). All face +z.

const W = PAL.wax;
const WO = PAL.waxOld;
const WS = PAL.waxShade;
const WD = PAL.waxDeep;
const G = PAL.gilt;

/** Drips of wax running down from a point: a few downward cones. */
function drips(b: FigureBuilder, joint: string, x: number, y: number, z: number, n: number, len: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = seed * 2.1 + i * 2.4;
    const l = len * (0.6 + ((seed * 7 + i * 3) % 5) * 0.12);
    b.add(joint, cone(0.035, l, 4), i % 2 ? WO : WS, { pos: [x + Math.sin(a) * 0.08, y - l / 2, z + Math.cos(a) * 0.05], rot: [Math.PI, 0, 0] });
  }
}

/**
 * Wachsgeweihter: a templar of the sun order who poured candle wax over himself to keep the light. It kept
 * him. A wick burns in his crown; he swings a heavy iron candlestick.
 */
export function buildWachsgeweihter(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.95, 0]);
  b.joint('legL', 'root', [-0.14, 0.95, 0]);
  b.joint('legR', 'root', [0.14, 0.95, 0]);
  b.joint('armL', 'body', [-0.34, 0.6, 0.02]);
  b.joint('armR', 'body', [0.34, 0.6, 0.02]);
  // tabard skirt over the hips, torso caked in wax, a gilt sun on the chest
  b.add('body', cyl(0.24, 0.32, 0.5, 7), PAL.robe, { pos: [0, -0.1, 0] });
  b.add('body', cyl(0.3, 0.24, 0.62, 7), WS, { pos: [0, 0.34, 0], rot: [0.1, 0, 0] });
  b.add('body', sphere(0.2, 6, 4), WO, { pos: [0.1, 0.48, 0.1], scale: [1.2, 0.8, 0.9] });
  b.add('body', cyl(0.1, 0.1, 0.03, 8), G, { pos: [0, 0.4, 0.28], rot: [Math.PI / 2 - 0.1, 0, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add('body', box(0.025, 0.07, 0.02), G, { pos: [Math.sin(a) * 0.15, 0.4 + Math.cos(a) * 0.15, 0.28], rot: [0, 0, -a] });
  }
  b.add('body', torus(0.2, 0.035, 3, 8), G, { pos: [0, 0.64, 0.02], rot: [Math.PI / 2, 0, 0] });
  drips(b, 'body', 0.18, 0.62, 0.12, 3, 0.3, 1);
  drips(b, 'body', -0.16, 0.6, 0.15, 3, 0.26, 2);
  // head sunk in wax: a lump, one side slumped, a dim ember eye, the wick on top
  b.add('body', sphere(0.17, 7, 5), WO, { pos: [0, 0.86, 0.04], scale: [1, 1.15, 1] });
  b.add('body', sphere(0.12, 6, 4), WS, { pos: [-0.08, 0.78, 0.08] });
  b.add('body', box(0.05, 0.03, 0.03), PAL.emberLight, { pos: [0.06, 0.88, 0.19], glow: 2.6 });
  b.add('body', box(0.015, 0.1, 0.015), PAL.charcoal, { pos: [0, 1.06, 0.02] });
  b.add('body', cone(0.03, 0.1, 4), PAL.flame, { pos: [0, 1.15, 0.02], glow: 2.4 });
  b.socket('flame0', 'body', [0, 1.17, 0.02]);
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.08, 0.07, 0.36, 6), WS, { pos: [0, -0.18, 0] });
    b.add(arm, cyl(0.07, 0.08, 0.32, 6), WO, { pos: [0, -0.48, 0.02] });
    b.add(arm, box(0.1, 0.11, 0.1), WS, { pos: [0, -0.68, 0.03] });
    drips(b, arm, 0, -0.3, 0.05, 2, 0.16, arm === 'armL' ? 3 : 4);
  }
  // the candlestick: iron shaft forward, a socket of gilt and a wax-swollen head with three stumps
  b.add('armR', cyl(0.03, 0.03, 1.1, 6), PAL.iron, { pos: [0, -0.68, 0.42], rot: [Math.PI / 2, 0, 0] });
  b.add('armR', cyl(0.12, 0.06, 0.12, 6), G, { pos: [0, -0.68, 0.98], rot: [Math.PI / 2, 0, 0] });
  b.add('armR', dodeca(0.17), WO, { pos: [0, -0.68, 1.12], scale: [1, 1, 1.2] });
  for (let i = 0; i < 3; i++) b.add('armR', cyl(0.035, 0.04, 0.14, 5), WO, { pos: [-0.08 + i * 0.08, -0.56, 1.12 + (i % 2) * 0.04] });
  for (const leg of ['legL', 'legR']) {
    b.add(leg, cyl(0.09, 0.08, 0.46, 6), PAL.robe, { pos: [0, -0.23, 0] });
    b.add(leg, cyl(0.08, 0.1, 0.4, 6), WS, { pos: [0, -0.66, 0] });
    b.add(leg, box(0.16, 0.1, 0.26), WO, { pos: [0, -0.9, 0.05] });
  }
  return b.build(makeFigureMaterial({ roughness: 0.72, metalness: 0.05 }), 1.85);
}

const GLASS = [PAL.glassBlue, PAL.glassRose, PAL.glassAmber];

/** Glasengel: an angel of stained glass and lead out of a broken window, hovering, wings of coloured panes. */
export function buildGlasengel(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.65, 0]);
  b.joint('wingL', 'body', [-0.16, 0.95, -0.12]);
  b.joint('wingR', 'body', [0.16, 0.95, -0.12]);
  b.joint('armL', 'body', [-0.22, 0.9, 0.04]);
  b.joint('armR', 'body', [0.22, 0.9, 0.04]);
  // robe of glass panes in a lead frame, tapering to a point below (no feet: it floats)
  b.add('body', cone(0.26, 0.9, 6), PAL.glassBlue, { pos: [0, 0.15, 0], rot: [Math.PI, 0, 0], glow: 0.3 });
  b.add('body', cyl(0.2, 0.27, 0.5, 6), PAL.glassRose, { pos: [0, 0.75, 0], glow: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    b.add('body', box(0.02, 1.25, 0.02), PAL.charcoal, { pos: [Math.sin(a) * 0.17, 0.38, Math.cos(a) * 0.17], rot: [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2] });
  }
  b.add('body', torus(0.22, 0.02, 3, 6), PAL.charcoal, { pos: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0] });
  b.add('body', box(0.12, 0.3, 0.02), PAL.glassAmber, { pos: [0, 0.78, 0.22], glow: 0.9 });
  // a pale porcelain face without features, a gilt halo behind
  b.add('body', sphere(0.13, 7, 5), PAL.marbleVein, { pos: [0, 1.15, 0.02], scale: [0.9, 1.1, 0.9] });
  b.add('body', torus(0.2, 0.022, 3, 12), G, { pos: [0, 1.2, -0.12], glow: 0.6 });
  b.add('body', box(0.1, 0.012, 0.01), PAL.glassAmber, { pos: [0, 1.17, 0.14], glow: 2.2 });
  // wings: fans of panes, the lead between
  for (const [joint, s] of [
    ['wingL', -1],
    ['wingR', 1],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      const a = 0.25 + i * 0.3;
      const l = 0.36 + i * 0.07;
      b.add(joint, box(0.12, l, 0.015), GLASS[(i + (s > 0 ? 1 : 0)) % 3], { pos: [s * Math.sin(a) * (0.12 + l / 2), Math.cos(a) * (0.12 + l / 2) - 0.05, 0], rot: [0, 0, -s * a], glow: 0.38 });
      b.add(joint, box(0.015, l, 0.02), PAL.charcoal, { pos: [s * (Math.sin(a) * (0.12 + l / 2) + 0.07), Math.cos(a) * (0.12 + l / 2) - 0.05, 0.005], rot: [0, 0, -s * a] });
    }
  }
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.05, 0.04, 0.42, 5), PAL.glassRose, { pos: [0, -0.2, 0], glow: 0.3 });
    b.add(arm, box(0.07, 0.1, 0.05), PAL.marbleVein, { pos: [0, -0.45, 0.02] });
  }
  // the shard it throws
  b.add('armR', cone(0.05, 0.22, 4), PAL.glassAmber, { pos: [0, -0.56, 0.06], rot: [Math.PI, 0, 0], glow: 1.4 });
  b.socket('hand', 'armR', [0, -0.56, 0.06]);
  return b.build(makeFigureMaterial({ roughness: 0.4, metalness: 0.1 }), 1.95);
}

/**
 * Glockenträger: a stooped bell ringer of the sun order in a torn robe, a bronze bell in his arms. He lifts it
 * and slams it down – the peal throws everything nearby off its feet.
 */
export function buildGlockentraeger(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.85, 0]);
  b.joint('legL', 'root', [-0.2, 0.85, 0]);
  b.joint('legR', 'root', [0.2, 0.85, 0]);
  b.joint('armL', 'body', [-0.46, 0.78, 0.18]);
  b.joint('armR', 'body', [0.46, 0.78, 0.18]);
  b.joint('bell', 'body', [0, 0.45, 0.62]);
  const R = PAL.robe;
  // heavy robe, hunched back with a hump, rope belt
  b.add('body', lathe([[0, -0.3], [0.48, -0.3], [0.46, 0.1], [0.4, 0.5], [0.3, 0.9], [0, 0.98]], 8), R, { rot: [0.25, 0, 0] });
  b.add('body', sphere(0.34, 7, 5), PAL.cloth, { pos: [0, 0.82, -0.2], scale: [1.2, 0.9, 1] });
  b.add('body', torus(0.43, 0.035, 3, 8), PAL.linen, { pos: [0, 0.12, 0.03], rot: [Math.PI / 2 - 0.25, 0, 0] });
  for (let i = 0; i < 4; i++) b.add('body', box(0.12, 0.3, 0.02), R, { pos: [-0.3 + i * 0.2, -0.4, 0.38 - (i % 2) * 0.05], rot: [0.2, 0, (i - 1.5) * 0.1] });
  // hood over a face in shadow; two pale eyes
  b.add('body', cone(0.3, 0.5, 7), PAL.cloth, { pos: [0, 1.02, 0.34], rot: [0.9, 0, 0] });
  b.add('body', sphere(0.18, 6, 4), PAL.void, { pos: [0, 0.92, 0.44] });
  b.addPair('body', () => box(0.04, 0.025, 0.02), 0xbfd8ff, { pos: [0.06, 0.94, 0.6], glow: 2.6 });
  // the bell: bronze, wide-mouthed, a gilt band, the crown with a ring the hands grip
  b.add('bell', lathe([[0, -0.28], [0.4, -0.3], [0.46, -0.32], [0.42, -0.25], [0.3, 0.05], [0.27, 0.3], [0.2, 0.48], [0, 0.5]], 10), PAL.brass, {});
  b.add('bell', cyl(0.36, 0.38, 0.05, 10), G, { pos: [0, -0.12, 0] });
  b.add('bell', torus(0.1, 0.03, 3, 8), PAL.iron, { pos: [0, 0.58, 0] });
  b.add('bell', sphere(0.09, 6, 4), PAL.iron, { pos: [0, -0.24, 0] });
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.12, 0.1, 0.4, 6), R, { pos: [0, -0.18, 0.04], rot: [-0.6, 0, 0] });
    b.add(arm, cyl(0.1, 0.12, 0.34, 6), R, { pos: [0, -0.32, 0.26], rot: [-1.3, 0, 0] });
    b.add(arm, box(0.13, 0.13, 0.15), PAL.bone, { pos: [0, -0.34, 0.45] });
  }
  for (const leg of ['legL', 'legR']) {
    b.add(leg, cyl(0.13, 0.11, 0.5, 6), PAL.cloth, { pos: [0, -0.3, 0] });
    b.add(leg, cyl(0.11, 0.13, 0.32, 6), PAL.leather, { pos: [0, -0.66, 0] });
    b.add(leg, box(0.22, 0.12, 0.32), PAL.leather, { pos: [0, -0.8, 0.06] });
  }
  return b.build(makeFigureMaterial({ roughness: 0.75, metalness: 0.2 }), 2.15);
}

const CROWN: [number, number, number, number][] = [
  // x, y, z, height of the candles of her crown and shoulders
  [0, 3.2, -0.05, 0.42],
  [-0.24, 3.08, 0.0, 0.32],
  [0.24, 3.08, 0.0, 0.34],
  [-0.42, 2.92, -0.08, 0.26],
  [0.42, 2.92, -0.08, 0.28],
  [-0.78, 2.5, -0.1, 0.3],
  [0.8, 2.52, -0.1, 0.24],
  [-0.62, 2.55, 0.2, 0.2],
  [0.6, 2.56, 0.2, 0.22],
];

/**
 * Die Wachsheilige: a giant saint of molten candles – no legs, a mound of wax she glides on, a crown and
 * shoulders of burning candles, a hollow face with a glowing heart in the chest, a broken gilt halo.
 * Her hands drip wax. Built 3.6 m tall.
 */
export function buildWachsheilige(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0, 0]);
  b.joint('armL', 'body', [-0.82, 2.35, 0.1]);
  b.joint('armR', 'body', [0.82, 2.35, 0.1]);
  b.joint('halo', 'body', [0, 3.0, -0.45]);
  // the mound of melted wax, the robe rising out of it
  b.add('body', lathe([[0, 0], [1.25, 0], [1.2, 0.12], [0.95, 0.3], [0.7, 0.55], [0, 0.6]], 10), WD);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add('body', sphere(0.32, 6, 3), i % 2 ? WS : WD, { pos: [Math.sin(a) * 0.95, 0.06, Math.cos(a) * 0.95], scale: [1, 0.3, 1.2] });
  }
  b.add('body', lathe([[0.75, 0.4], [0.62, 1.2], [0.5, 1.9], [0.62, 2.3], [0.5, 2.55], [0, 2.6]], 9), WS);
  // folds of the robe as long drips
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add('body', cyl(0.06, 0.1, 1.5, 5), i % 2 ? WD : WO, { pos: [Math.sin(a) * 0.64, 1.2, Math.cos(a) * 0.62], rot: [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12] });
  }
  // the heart: a glowing core behind a split in the wax
  b.add('body', box(0.16, 0.5, 0.1), PAL.emberDeep, { pos: [0, 1.95, 0.5], glow: 1.6 });
  b.add('body', sphere(0.17, 7, 5), PAL.emberLight, { pos: [0, 1.95, 0.42], glow: 2.8 });
  b.socket('core', 'body', [0, 1.95, 0.6]);
  // the head: a smooth veiled oval, a dark hollow for the face, gilt diadem
  b.add('body', sphere(0.36, 8, 6), WO, { pos: [0, 2.82, 0.05], scale: [0.9, 1.15, 0.95] });
  b.add('body', sphere(0.22, 7, 5), PAL.void, { pos: [0, 2.78, 0.22], scale: [0.85, 1.1, 0.6] });
  b.add('body', box(0.06, 0.04, 0.03), PAL.flame, { pos: [-0.08, 2.82, 0.36], glow: 3 });
  b.add('body', box(0.06, 0.04, 0.03), PAL.flame, { pos: [0.08, 2.82, 0.36], glow: 3 });
  b.add('body', torus(0.33, 0.04, 3, 12, Math.PI), G, { pos: [0, 2.98, 0.08], rot: [0.2, 0, 0] });
  // candles of the crown and shoulders
  CROWN.forEach(([x, y, z, h], i) => {
    b.add('body', cyl(0.055, 0.07, h, 6), i % 2 ? WO : W, { pos: [x, y + h / 2, z] });
    b.add('body', cone(0.04, 0.12, 4), PAL.flame, { pos: [x, y + h + 0.07, z], glow: 1.7 });
    if (i < 3) b.socket('flame' + i, 'body', [x, y + h + 0.1, z]);
  });
  // shoulders: big lumps of wax the candles stand in
  b.addPair('body', () => sphere(0.36, 7, 4), WD, { pos: [0.7, 2.38, 0.0], scale: [1.1, 0.8, 1] });
  // the broken halo: a gilt ring with half its rays
  b.add('halo', torus(0.78, 0.05, 3, 16, Math.PI * 1.4), G, { rot: [0, 0, 0.5], glow: 0.5 });
  for (let i = 0; i < 7; i++) {
    const a = 0.5 + (i / 7) * Math.PI * 1.4;
    b.add('halo', box(0.06, 0.34, 0.04), G, { pos: [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0], rot: [0, 0, a - Math.PI / 2], glow: 0.4 });
  }
  // arms: long sleeves of wax, open hands that pour
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.2, 0.17, 0.8, 7), WS, { pos: [0, -0.38, 0.05] });
    b.add(arm, cyl(0.17, 0.24, 0.7, 7), WD, { pos: [0, -1.0, 0.12] });
    b.add(arm, box(0.24, 0.12, 0.3), WS, { pos: [0, -1.4, 0.2] });
    drips(b, arm, 0, -1.42, 0.22, 4, 0.36, arm === 'armL' ? 5 : 6);
  }
  b.socket('hand', 'armR', [0, -1.45, 0.25]);
  return b.build(makeFigureMaterial({ roughness: 0.68, metalness: 0.05 }), 3.6);
}
