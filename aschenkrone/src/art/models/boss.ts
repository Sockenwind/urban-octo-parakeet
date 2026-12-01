import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, ico, sphere, torus, type Rig } from '../kit';
import { PAL } from '../palette';

/** Der Grubenvogt: hulking overseer, giant hammer, caged ember core on his back. */
export function buildGrubenvogt(): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 1.55, 0]);
  b.joint('legL', 'root', [-0.42, 1.55, 0]);
  b.joint('legR', 'root', [0.42, 1.55, 0]);
  b.joint('armL', 'body', [-0.92, 1.15, 0.15]);
  b.joint('armR', 'body', [0.92, 1.15, 0.15]);
  b.joint('cage', 'body', [0, 1.05, -0.62]);
  b.joint('cageDoor', 'cage', [0, 0, 0]);
  const I = PAL.iron;
  const R = PAL.rust;
  b.add('body', box(1.1, 0.45, 0.8), PAL.leather, { pos: [0, 0.05, 0] });
  b.add('body', box(0.5, 0.5, 0.15), R, { pos: [0, -0.15, 0.42] });
  b.add('body', box(1.5, 1.05, 1.0), I, { pos: [0, 0.75, 0.08], rot: [0.3, 0, 0] });
  b.add('body', box(1.2, 0.5, 0.12), R, { pos: [0, 0.8, 0.58], rot: [0.3, 0, 0] });
  b.add('body', box(0.2, 0.9, 0.14), PAL.steel, { pos: [0, 0.78, 0.62], rot: [0.3, 0, 0] });
  b.addPair('body', () => sphere(0.42, 6, 4), R, { pos: [0.78, 1.22, 0.12], scale: [1.2, 0.8, 1.1] });
  b.addPair('body', () => cone(0.1, 0.35, 4), I, { pos: [0.85, 1.55, 0.1], rot: [0, 0, -0.3] });
  // small head with a grated helm
  b.add('body', box(0.42, 0.42, 0.42), I, { pos: [0, 1.42, 0.55] });
  for (let i = 0; i < 4; i++) b.add('body', box(0.035, 0.3, 0.04), PAL.steel, { pos: [-0.12 + i * 0.08, 1.4, 0.77] });
  b.addPair('body', () => box(0.07, 0.04, 0.03), 0xff5a20, { pos: [0.08, 1.45, 0.75], glow: 3.5 });
  // chains
  for (let i = 0; i < 5; i++) b.add('body', torus(0.07, 0.02, 3, 6), I, { pos: [0.55, 0.3 - i * 0.12, 0.5], rot: [0, i % 2 ? Math.PI / 2 : 0, 0] });
  // cage with the captured core
  b.add('cage', box(0.9, 0.08, 0.7), I, { pos: [0, 0.5, 0] });
  b.add('cage', box(0.9, 0.08, 0.7), I, { pos: [0, -0.45, 0] });
  for (const [x, z] of [
    [-0.42, -0.32],
    [0.42, -0.32],
    [-0.42, 0.32],
    [0.42, 0.32],
  ])
    b.add('cage', box(0.07, 0.95, 0.07), I, { pos: [x, 0.02, z] });
  b.add('cage', ico(0.28, 0), PAL.emberLight, { pos: [0, 0.02, 0], glow: 3.2 });
  b.add('cage', ico(0.18, 0), PAL.flame, { pos: [0, 0.02, 0], glow: 4 });
  for (let i = 0; i < 5; i++) b.add('cageDoor', box(0.04, 0.9, 0.04), PAL.steel, { pos: [-0.3 + i * 0.15, 0.02, -0.34] });
  b.socket('core', 'cage', [0, 0.02, -0.2]);
  // arms
  for (const arm of ['armL', 'armR']) {
    b.add(arm, box(0.38, 0.75, 0.38), I, { pos: [0, -0.35, 0] });
    b.add(arm, box(0.45, 0.65, 0.45), R, { pos: [0, -1.0, 0.05] });
    b.add(arm, box(0.5, 0.12, 0.5), PAL.steel, { pos: [0, -0.72, 0.05] });
    b.add(arm, box(0.36, 0.3, 0.36), PAL.leather, { pos: [0, -1.42, 0.08] });
  }
  // giant hammer
  b.add('armR', cyl(0.07, 0.07, 2.4, 6), PAL.woodLight, { pos: [0, -1.45, 0.75], rot: [Math.PI / 2, 0, 0] });
  b.add('armR', box(0.95, 0.6, 0.6), I, { pos: [0, -1.45, 1.95] });
  b.add('armR', box(1.0, 0.15, 0.65), R, { pos: [0, -1.45, 1.95] });
  b.add('armR', box(0.6, 0.06, 0.06), PAL.ember, { pos: [0, -1.14, 1.95], glow: 1.5 });
  b.socket('hammer', 'armR', [0, -1.45, 1.95]);
  for (const leg of ['legL', 'legR']) {
    b.add(leg, box(0.45, 0.8, 0.5), PAL.leather, { pos: [0, -0.4, 0] });
    b.add(leg, box(0.5, 0.25, 0.25), I, { pos: [0, -0.85, 0.2] });
    b.add(leg, box(0.42, 0.65, 0.45), I, { pos: [0, -1.15, 0] });
    b.add(leg, box(0.5, 0.18, 0.7), R, { pos: [0, -1.46, 0.1] });
  }
  return b.build(makeFigureMaterial({ roughness: 0.7, metalness: 0.35 }), 3.4);
}
