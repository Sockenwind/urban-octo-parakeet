import { box, ico, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, hull, prism, slab, type Field, type Vec } from '../sdf';

const EYE = 0xff5a20;
/** old rust on the large plates: the bright rust stays for rims and bands */
const RUST_DEEP = 0x5c3a22;

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

/** An octagonal block: half widths `rx`, `rz` with the corners cut, half height `hy`. */
function octo(c: Vec, rx: number, rz: number, hy: number): Field {
  const d = (0.82 * (rx + rz)) / Math.SQRT2;
  return hull(c, [
    [1, 0, 0, rx],
    [-1, 0, 0, rx],
    [0, 0, 1, rz],
    [0, 0, -1, rz],
    [1, 0, 1, d],
    [1, 0, -1, d],
    [-1, 0, 1, d],
    [-1, 0, -1, d],
    [0, 1, 0, hy],
    [0, -1, 0, hy],
  ]);
}

function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 1.55, 0]);
  f.joint('legL', 'root', [-0.42, 1.55, 0]);
  f.joint('legR', 'root', [0.42, 1.55, 0]);
  f.joint('armL', 'body', [-0.92, 1.15, 0.15]);
  f.joint('armR', 'body', [0.92, 1.15, 0.15]);
  f.joint('cage', 'body', [0, 1.05, -0.62]);
  f.joint('cageDoor', 'cage', [0, 0, 0]);
  f.socket('core', 'cage', [0, 0.02, -0.2]);
  f.socket('hammer', 'armR', [0, -1.45, 1.95]);
  return f;
}

/**
 * Der Grubenvogt: the hulking overseer of the pit. A barrel chest of iron plates leaning forward, a small grated
 * helm sunk between stepped, spiked pauldrons, a leather apron and chains, a smith's hammer with an octagonal head
 * and ember runes, and on his back a cage with a captured ember core whose heat leaks through a seam in his chest.
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  const plate = { metal: true };
  // hips: leather, a broad belt with a brass buckle, the apron, chains
  f.add(prism([0, 1.36, 0.02], [0, 1.78, 0.02], 0.56, 0.62, 7), { ...B, color: PAL.leather, blend: 0 });
  f.add(prism([0, 1.72, 0.02], [0, 1.85, 0.02], 0.645, 0.645, 7), { ...B, color: PAL.charcoal, blend: 0 });
  f.add(slab([0, 1.78, 0.66], [0.13, 0.1, 0.04], 0.015), { ...B, ...plate, color: PAL.brass, blend: 0 });
  const cloth = slab([0, 1.25, 0.56], [0.31, 0.36, 0.035], 0.01, [0.1, 0, 0]);
  const apron: Field = (x, y, z) => Math.max(cloth(x, y, z), 0.93 + 0.07 * zig(x * 5.5) - y);
  apron.bound = cloth.bound;
  f.add(apron, { ...B, color: PAL.leather, blend: 0.02 });
  for (let i = 0; i < 5; i++) f.part('body', torus(0.07, 0.022, 3, 6), PAL.iron, { pos: [0.5, 0.1 - i * 0.12, 0.48], rot: [0, i % 2 ? Math.PI / 2 : 0, 0] });
  for (let i = 0; i < 4; i++) f.part('body', torus(0.06, 0.02, 3, 6), PAL.iron, { pos: [-0.56, 0.05 - i * 0.11, 0.4], rot: [0, i % 2 ? Math.PI / 2 : 0, 0] });

  // the barrel chest: an octagon of plates, wider at the shoulders, leaning forward
  const chest = hull(
    [0, 2.35, 0.12],
    [
      [0, 0, 1, 0.5],
      [0, 0, -1, 0.45],
      [1, 0, 0, 0.85],
      [-1, 0, 0, 0.85],
      [1, 0, 1, 0.78],
      [-1, 0, 1, 0.78],
      [1, 0, -1, 0.74],
      [-1, 0, -1, 0.74],
      [0, 1, 0, 0.55],
      [0, -1, 0, 0.55],
      [1, -0.45, 0, 0.78],
      [-1, -0.45, 0, 0.78],
      [0, -0.4, 1, 0.5],
    ],
    [0.34, 0, 0],
  );
  f.add(chest, { ...B, ...plate, color: PAL.iron, blend: 0.04 });
  // riveted breast plate with a steel ridge; the core's heat leaks through a seam below it
  f.add(slab([0, 2.23, 0.62], [0.55, 0.3, 0.05], 0.015, [0.34, 0, 0]), { ...B, ...plate, color: RUST_DEEP, blend: 0 });
  f.add(slab([0, 2.25, 0.66], [0.07, 0.42, 0.05], 0.015, [0.34, 0, 0]), { ...B, ...plate, color: PAL.steel, blend: 0 });
  for (const x of [-0.42, 0.42]) f.add(ball([x, 2.42, 0.74], 0.05), { ...B, ...plate, color: PAL.steelLight, blend: 0 });
  f.seam('body', chest, [[-0.5, 1.95, 1.4], [-0.2, 1.97, 1.4], [0.08, 1.93, 1.4], [0.35, 1.97, 1.4], [0.55, 1.94, 1.4]], [0, 0, -1], 0.024, PAL.emberDeep, 1.2);
  // collar the head sinks into
  f.add(prism([0, 2.68, 0.3], [0, 2.92, 0.45], 0.5, 0.44, 7), { ...B, ...plate, color: PAL.iron, blend: 0.03 });

  // pauldrons: stepped iron domes with a rust rim and two spikes each
  for (const s of [-1, 1]) {
    const x = 0.82 * s;
    f.add(prism([x, 2.6, 0.1], [x, 2.69, 0.1], 0.6, 0.6, 8, Math.PI / 8), { ...B, ...plate, color: PAL.rust, blend: 0 });
    f.add(prism([x, 2.66, 0.1], [x, 3.0, 0.1], 0.55, 0.32, 8, Math.PI / 8), { ...B, ...plate, color: PAL.iron, blend: 0 });
    f.add(prism([x, 2.99, 0.1], [x, 3.1, 0.1], 0.3, 0.14, 8, Math.PI / 8), { ...B, ...plate, color: PAL.iron, blend: 0 });
    f.spike('body', [0.95 * s, 2.98, 0.02], [1.1 * s, 3.42, -0.06], 0.09, PAL.steel, { sides: 5 });
    f.spike('body', [0.74 * s, 2.98, 0.36], [0.8 * s, 3.28, 0.52], 0.07, PAL.steel, { sides: 5 });
  }

  // the small grated helm: a hexagonal pot with a pointed top and a crest; the eyes burn behind the bars
  f.add(prism([0, 2.76, 0.62], [0, 3.2, 0.62], 0.25, 0.27, 6), { ...B, ...plate, color: PAL.iron, blend: 0.02 });
  f.add(prism([0, 3.19, 0.62], [0, 3.42, 0.62], 0.27, 0.02, 6), { ...B, ...plate, color: PAL.iron, blend: 0 });
  f.add(slab([0, 3.3, 0.62], [0.03, 0.1, 0.22], 0.01), { ...B, ...plate, color: PAL.steel, blend: 0 });
  f.cut(slab([0, 2.98, 0.9], [0.17, 0.12, 0.1], 0.01), { bone: 'body', blend: 0.01 });
  f.paint(slab([0, 2.98, 0.79], [0.16, 0.11, 0.03], 0.005), PAL.void);
  for (const s of [-1, 1]) f.paint(ball([0.075 * s, 2.99, 0.79], 0.045), EYE, 2.4);
  for (let i = 0; i < 4; i++) f.part('body', box(0.04, 0.27, 0.04), PAL.steel, { pos: [-0.12 + i * 0.08, 1.43, 0.85] });

  // the cage with the captured core; its back is the door the hero breaks open
  const C = { bone: 'cage' };
  f.add(slab([0, 3.1, -0.62], [0.45, 0.04, 0.35], 0.01), { ...C, ...plate, color: PAL.iron, blend: 0 });
  f.add(slab([0, 2.15, -0.62], [0.45, 0.04, 0.35], 0.01), { ...C, ...plate, color: PAL.iron, blend: 0 });
  for (const [x, z] of [
    [-0.42, -0.3],
    [0.42, -0.3],
    [-0.42, 0.3],
    [0.42, 0.3],
  ])
    f.add(slab([x, 2.62, -0.62 + z], [0.035, 0.48, 0.035], 0.008), { ...C, ...plate, color: PAL.iron, blend: 0 });
  for (const s of [-1, 1]) f.add(slab([0.3 * s, 2.6, -0.36], [0.05, 0.3, 0.1], 0.01), { ...B, ...plate, color: PAL.iron, blend: 0.02 });
  f.part('cage', ico(0.28, 0), PAL.emberLight, { pos: [0, 0.02, 0], glow: 2.6 });
  f.part('cage', ico(0.17, 0), PAL.flame, { pos: [0, 0.02, 0], glow: 3.2 });
  for (let i = 0; i < 5; i++) f.part('cageDoor', box(0.045, 0.9, 0.045), PAL.steel, { pos: [-0.3 + i * 0.15, 0.02, -0.34] });

  for (const s of [1, -1]) {
    // arms: iron upper arm, rust gauntlet with a steel bracer, a leather fist
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm, ...plate };
    const x = 0.92 * s;
    f.add(prism([x, 2.7, 0.15], [x, 1.98, 0.15], 0.23, 0.19, 6), { ...A, color: PAL.iron, blend: 0 });
    f.add(ball([x, 1.96, 0.17], 0.21), { ...A, color: RUST_DEEP, blend: 0.02 });
    f.add(prism([x, 1.95, 0.2], [x, 1.35, 0.2], 0.26, 0.31, 6), { ...A, color: RUST_DEEP, blend: 0.02 });
    f.add(prism([x, 1.88, 0.2], [x, 1.78, 0.2], 0.33, 0.33, 6), { ...A, color: PAL.steel, blend: 0 });
    f.add(slab([x, 1.26, 0.23], [0.19, 0.15, 0.2], 0.06), { bone: arm, color: PAL.leather, blend: 0.02 });
    // legs: leather thighs, iron knee guards and greaves, heavy boots with a rust toe cap
    const leg = s > 0 ? 'legR' : 'legL';
    const L = { bone: leg };
    const lx = 0.42 * s;
    f.add(prism([lx, 1.55, 0], [lx, 0.95, 0], 0.3, 0.25, 6), { ...L, color: PAL.leather, blend: 0 });
    f.add(prism([lx, 0.74, 0], [lx, 0.12, 0], 0.25, 0.3, 6), { ...L, ...plate, color: PAL.iron, blend: 0.02 });
    f.add(slab([lx, 0.72, 0.2], [0.21, 0.14, 0.12], 0.03, [-0.2, 0, 0]), { ...L, ...plate, color: PAL.iron, blend: 0 });
    f.add(slab([lx, 0.1, 0.1], [0.26, 0.1, 0.37], 0.04), { ...L, color: PAL.charcoal, blend: 0.02 });
    f.add(slab([lx, 0.19, 0.42], [0.27, 0.03, 0.09], 0.01), { ...L, ...plate, color: PAL.rust, blend: 0 });
  }

  // the smith's hammer: shaft forward, octagonal head with the striking face down, rust bands, ember runes
  const H = { bone: 'armR' };
  const hx = 0.92;
  f.add(cone([hx, 1.25, -0.35], [hx, 1.25, 1.95], 0.075, 0.075), { ...H, color: PAL.woodLight, blend: 0 });
  f.add(octo([hx, 1.25, 2.1], 0.52, 0.33, 0.45), { ...H, ...plate, color: PAL.iron, blend: 0 });
  for (const y of [1.5, 1.0]) f.add(octo([hx, y, 2.1], 0.55, 0.36, 0.065), { ...H, ...plate, color: PAL.rust, blend: 0 });
  for (const s of [-1, 1]) {
    f.cut(slab([hx + 0.53 * s, 1.25, 2.1], [0.025, 0.15, 0.03], 0.005), { bone: 'armR', blend: 0.005 });
    f.paint(slab([hx + 0.52 * s, 1.25, 2.1], [0.04, 0.165, 0.045], 0.005), PAL.ember, 1.4);
  }
  f.spike('armR', [hx, 1.69, 2.1], [hx, 2.0, 2.1], 0.12, PAL.steel, { sides: 5 });
}

export const GRUBENVOGT: FigureSpec = {
  skeleton,
  sculpt,
  mesh: { cell: 0.03, min: [-1.55, -0.02, -1.05], max: [1.55, 3.5, 2.5], tol: 0.01 },
  material: { roughness: 0.7, metalness: 0.35 },
  height: 3.4,
};
