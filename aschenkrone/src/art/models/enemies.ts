import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, dodeca, extrude, ico, lathe, sphere, type Rig } from '../kit';
import { PAL } from '../palette';

/** Aschling: small, hunched, charcoal body with glowing ember cracks. */
export function buildAschling(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.55, 0]);
  b.joint('legL', 'root', [-0.1, 0.55, 0]);
  b.joint('legR', 'root', [0.1, 0.55, 0]);
  b.joint('armL', 'body', [-0.2, 0.3, 0.1]);
  b.joint('armR', 'body', [0.2, 0.3, 0.1]);
  const C = 0x2b2420;
  b.add('body', box(0.34, 0.38, 0.26), C, { pos: [0, 0.18, 0.04], rot: [0.55, 0, 0] });
  b.add('body', box(0.28, 0.16, 0.22), 0x26201c, { pos: [0, -0.02, 0], rot: [0.2, 0, 0] });
  b.add('body', box(0.035, 0.26, 0.03), PAL.ember, { pos: [0.06, 0.2, 0.2], rot: [0.55, 0, 0.3], glow: 1.6 });
  b.add('body', box(0.03, 0.2, 0.03), PAL.emberLight, { pos: [-0.08, 0.14, 0.18], rot: [0.55, 0, -0.5], glow: 1.6 });
  b.add('body', box(0.22, 0.03, 0.03), PAL.ember, { pos: [0, 0.28, -0.08], rot: [0.55, 0, 0.1], glow: 1.2 });
  b.add('body', dodeca(0.15), C, { pos: [0, 0.4, 0.24], scale: [1, 0.9, 1.15] });
  b.add('body', box(0.16, 0.05, 0.12), 0x26201c, { pos: [0, 0.3, 0.32] });
  b.addPair('body', () => box(0.055, 0.04, 0.03), PAL.emberLight, { pos: [0.055, 0.43, 0.37], glow: 3.2 });
  b.addPair('body', () => cone(0.035, 0.12, 4), C, { pos: [0.1, 0.55, 0.18], rot: [-0.4, 0, -0.4] });
  for (const arm of ['armL', 'armR']) {
    b.add(arm, box(0.07, 0.28, 0.08), C, { pos: [0, -0.14, 0] });
    b.add(arm, box(0.06, 0.26, 0.07), C, { pos: [0, -0.4, 0.04], rot: [-0.3, 0, 0] });
    b.add(arm, cone(0.03, 0.14, 4), 0x3a2a20, { pos: [0, -0.58, 0.1], rot: [-2.6, 0, 0] });
    b.add(arm, box(0.025, 0.2, 0.025), PAL.ember, { pos: [0, -0.3, 0.045], glow: 1.4 });
  }
  for (const leg of ['legL', 'legR']) {
    b.add(leg, box(0.09, 0.3, 0.1), C, { pos: [0, -0.15, 0.03], rot: [-0.3, 0, 0] });
    b.add(leg, box(0.08, 0.28, 0.09), C, { pos: [0, -0.4, -0.02], rot: [0.25, 0, 0] });
    b.add(leg, box(0.1, 0.05, 0.18), C, { pos: [0, -0.53, 0.04] });
  }
  return b.build(makeFigureMaterial({ roughness: 0.9, metalness: 0 }), 1.1);
}

/** Salzgräber: skeletal miner encrusted with salt, pickaxe, helmet with dead lamp. */
export function buildSalzgraeber(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.95, 0]);
  b.joint('legL', 'root', [-0.12, 0.95, 0]);
  b.joint('legR', 'root', [0.12, 0.95, 0]);
  b.joint('armL', 'body', [-0.3, 0.52, 0]);
  b.joint('armR', 'body', [0.3, 0.52, 0]);
  const B = PAL.bone;
  const S = PAL.salt;
  b.add('body', box(0.32, 0.12, 0.2), B, { pos: [0, 0, 0] });
  b.add('body', cyl(0.05, 0.05, 0.4, 5), B, { pos: [0, 0.2, -0.04] });
  b.add('body', cyl(0.22, 0.16, 0.42, 6), B, { pos: [0, 0.34, 0], rot: [0.15, 0, 0] });
  b.add('body', box(0.3, 0.32, 0.05), 0x2a2420, { pos: [0, 0.34, 0.16], rot: [0.15, 0, 0] });
  for (let i = 0; i < 4; i++) b.add('body', box(0.4, 0.035, 0.3), B, { pos: [0, 0.22 + i * 0.08, 0.02], rot: [0.15, 0, 0] });
  b.add('body', dodeca(0.13), S, { pos: [0.14, 0.45, 0.1], scale: [1.2, 0.8, 0.9] });
  b.add('body', dodeca(0.1), S, { pos: [-0.16, 0.3, 0.12] });
  b.add('body', box(0.22, 0.3, 0.06), PAL.leather, { pos: [0, 0.32, -0.18] });
  // skull + helmet
  b.add('body', sphere(0.13, 6, 4), B, { pos: [0, 0.66, 0.05], scale: [1, 1.05, 1.15] });
  b.add('body', box(0.14, 0.07, 0.12), B, { pos: [0, 0.56, 0.12] });
  b.addPair('body', () => box(0.04, 0.035, 0.03), 0xff4a2a, { pos: [0.045, 0.68, 0.18], glow: 2.6 });
  b.add('body', cyl(0.15, 0.16, 0.12, 7), PAL.rust, { pos: [0, 0.76, 0.03] });
  b.add('body', cyl(0.22, 0.22, 0.025, 7), PAL.rust, { pos: [0, 0.71, 0.03] });
  b.add('body', box(0.09, 0.08, 0.06), PAL.iron, { pos: [0, 0.76, 0.18] });
  b.add('body', box(0.06, 0.05, 0.02), 0x38342c, { pos: [0, 0.76, 0.215] });
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.035, 0.035, 0.32, 5), B, { pos: [0, -0.16, 0] });
    b.add(arm, cyl(0.03, 0.03, 0.3, 5), B, { pos: [0, -0.46, 0] });
    b.add(arm, box(0.07, 0.09, 0.06), B, { pos: [0, -0.64, 0.02] });
  }
  b.add('armL', dodeca(0.07), S, { pos: [0, -0.3, 0.02] });
  // pickaxe (head along socket)
  b.add('armR', cyl(0.025, 0.025, 1.0, 5), PAL.woodLight, { pos: [0, -0.66, 0.35], rot: [Math.PI / 2, 0, 0] });
  b.add('armR', extrude([[-0.38, -0.02], [0, 0.05], [0.38, -0.02], [0.4, -0.06], [0, -0.03], [-0.4, -0.06]], 0.05), PAL.iron, {
    pos: [0, -0.62, 0.82],
    rot: [Math.PI / 2, Math.PI / 2, 0],
  });
  for (const leg of ['legL', 'legR']) {
    b.add(leg, cyl(0.04, 0.035, 0.45, 5), B, { pos: [0, -0.23, 0] });
    b.add(leg, cyl(0.035, 0.03, 0.4, 5), B, { pos: [0, -0.66, 0] });
    b.add(leg, box(0.13, 0.12, 0.24), PAL.leather, { pos: [0, -0.88, 0.04] });
  }
  b.add('legR', dodeca(0.08), S, { pos: [0, -0.45, 0.03] });
  return b.build(makeFigureMaterial({ roughness: 0.85, metalness: 0.05 }), 1.75);
}

/** Kerzenmönch: robed figure, hood, three burning candles on the head. */
export function buildKerzenmoench(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0, 0]);
  b.joint('armL', 'body', [-0.27, 1.22, 0.02]);
  b.joint('armR', 'body', [0.27, 1.22, 0.02]);
  const R = PAL.robe;
  b.add(
    'body',
    lathe(
      [
        [0.0, 0],
        [0.42, 0],
        [0.36, 0.5],
        [0.26, 1.0],
        [0.22, 1.25],
        [0.0, 1.3],
      ],
      7,
    ),
    R,
  );
  b.add('body', box(0.5, 0.06, 0.38), 0x241c1b, { pos: [0, 0.82, 0] });
  b.add('body', box(0.08, 0.5, 0.04), PAL.wax, { pos: [0, 0.6, 0.31], rot: [-0.1, 0, 0] });
  // hood
  b.add('body', cone(0.24, 0.42, 6), 0x2a201f, { pos: [0, 1.48, -0.02], rot: [-0.15, 0, 0] });
  b.add('body', sphere(0.16, 6, 4), 0x0c0a0a, { pos: [0, 1.4, 0.06] });
  b.addPair('body', () => box(0.04, 0.025, 0.02), PAL.emberLight, { pos: [0.05, 1.42, 0.2], glow: 3 });
  // candles on the head
  const candles: [number, number, number][] = [
    [0, 1.72, -0.04],
    [-0.12, 1.62, 0.02],
    [0.12, 1.62, 0.02],
  ];
  candles.forEach(([x, y, z], i) => {
    const h = i === 0 ? 0.2 : 0.14;
    b.add('body', cyl(0.035, 0.04, h, 6), PAL.wax, { pos: [x, y, z] });
    b.add('body', cone(0.025, 0.08, 4), PAL.flame, { pos: [x, y + h / 2 + 0.04, z], glow: 1.6 });
    b.socket('flame' + i, 'body', [x, y + h / 2 + 0.06, z]);
  });
  b.add('body', cyl(0.09, 0.11, 0.06, 6), PAL.wax, { pos: [0, 0.05, 0.36], rot: [0.4, 0, 0] });
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.07, 0.1, 0.5, 6), R, { pos: [0, -0.25, 0.02] });
    b.add(arm, box(0.07, 0.09, 0.07), PAL.bone, { pos: [0, -0.52, 0.04] });
  }
  b.add('armR', cyl(0.06, 0.05, 0.1, 6), PAL.iron, { pos: [0, -0.6, 0.08] });
  b.add('armR', sphere(0.05, 5, 3), PAL.ember, { pos: [0, -0.56, 0.08], glow: 2.5 });
  b.socket('hand', 'armR', [0, -0.55, 0.08]);
  return b.build(makeFigureMaterial({ roughness: 0.95, metalness: 0 }), 1.75);
}

/** Schattenbrut: smoky, half-transparent wraith with violet eyes. */
export function buildSchattenbrut(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.55, 0]);
  b.joint('armL', 'body', [-0.22, 0.38, 0.05]);
  b.joint('armR', 'body', [0.22, 0.38, 0.05]);
  const D = 0x1a1024;
  const M = 0x2c1a40;
  b.add('body', ico(0.26, 0), D, { pos: [0, 0.28, 0], scale: [1, 1.2, 0.9] });
  b.add('body', ico(0.2, 0), M, { pos: [0, 0.02, -0.04], scale: [1, 1.1, 1] });
  b.add('body', cone(0.18, 0.55, 5), D, { pos: [0, -0.32, -0.06], rot: [Math.PI + 0.25, 0, 0] });
  b.add('body', cone(0.08, 0.4, 4), M, { pos: [0.12, -0.3, 0], rot: [Math.PI + 0.3, 0, 0.3] });
  b.add('body', cone(0.08, 0.4, 4), M, { pos: [-0.12, -0.3, 0], rot: [Math.PI + 0.3, 0, -0.3] });
  b.add('body', ico(0.16, 0), D, { pos: [0, 0.6, 0.1] });
  b.addPair('body', () => box(0.055, 0.03, 0.03), 0xb07cff, { pos: [0.06, 0.62, 0.24], glow: 3.4 });
  b.add('body', box(0.3, 0.02, 0.2), PAL.shadowMagic, { pos: [0, 0.3, 0.15], glow: 0.6 });
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cone(0.06, 0.55, 4), D, { pos: [0, -0.27, 0.05], rot: [Math.PI, 0, 0] });
    b.add(arm, cone(0.025, 0.18, 3), PAL.shadowMagic, { pos: [0, -0.56, 0.08], rot: [Math.PI - 0.4, 0, 0], glow: 1.2 });
  }
  return b.build(makeFigureMaterial({ roughness: 1, metalness: 0, transparent: true, opacity: 0.88 }), 1.2);
}
