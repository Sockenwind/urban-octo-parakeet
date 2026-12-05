import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, ico, sphere, torus, type Rig } from '../kit';
import { PAL } from '../palette';

/**
 * Der Grubenvogt: hulking, hunched overseer – barrel chest, small grated helm sunk between spiked pauldrons,
 * a smith's hammer with an octagonal head and a caged ember core on his back. Faces +z.
 */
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
  const L = PAL.leather;

  // --- hips: belt, apron, hanging chains
  b.add('body', cyl(0.62, 0.56, 0.42, 7), L, { pos: [0, 0.05, 0.02] });
  b.add('body', cyl(0.64, 0.64, 0.12, 7), PAL.charcoal, { pos: [0, 0.2, 0.02] });
  b.add('body', box(0.26, 0.2, 0.08), PAL.brass, { pos: [0, 0.2, 0.62] });
  b.add('body', box(0.62, 0.72, 0.07), L, { pos: [0, -0.3, 0.52], rot: [0.1, 0, 0] });
  for (let i = 0; i < 5; i++) b.add('body', torus(0.07, 0.022, 3, 6), I, { pos: [0.5, 0.1 - i * 0.12, 0.48], rot: [0, i % 2 ? Math.PI / 2 : 0, 0] });
  for (let i = 0; i < 4; i++) b.add('body', torus(0.06, 0.02, 3, 6), I, { pos: [-0.56, 0.05 - i * 0.11, 0.4], rot: [0, i % 2 ? Math.PI / 2 : 0, 0] });

  // --- hunched barrel chest, wider at the shoulders, leaning forward
  b.add('body', cyl(0.92, 0.6, 1.2, 7), I, { pos: [0, 0.78, 0.1], rot: [0.34, 0, 0], scale: [1, 1, 0.8] });
  // riveted breast plate with a steel ridge and a glowing seam (the core's heat leaks through)
  b.add('body', box(1.1, 0.62, 0.12), R, { pos: [0, 0.82, 0.68], rot: [0.34, 0, 0] });
  b.add('body', box(0.16, 0.86, 0.1), PAL.steel, { pos: [0, 0.8, 0.75], rot: [0.34, 0, 0] });
  b.add('body', box(0.8, 0.035, 0.04), PAL.emberDeep, { pos: [0, 0.5, 0.67], rot: [0.34, 0, 0], glow: 1.1 });
  for (const x of [-0.42, 0.42]) b.add('body', sphere(0.05, 4, 3), PAL.steelLight, { pos: [x, 1.0, 0.8] });
  // collar the head sinks into
  b.add('body', cyl(0.46, 0.56, 0.26, 7), I, { pos: [0, 1.24, 0.42], rot: [0.2, 0, 0] });

  // --- pauldrons: domed iron with a rust rim and two spikes each
  b.addPair('body', () => sphere(0.46, 7, 4), I, { pos: [0.82, 1.24, 0.1], scale: [1.15, 0.72, 1.1] });
  b.addPair('body', () => cyl(0.54, 0.56, 0.12, 7), R, { pos: [0.82, 1.1, 0.1], scale: [1.1, 1, 1.05] });
  b.addPair('body', () => cone(0.09, 0.42, 5), PAL.steel, { pos: [0.92, 1.6, 0.0], rot: [0, 0, -0.35] });
  b.addPair('body', () => cone(0.07, 0.3, 5), PAL.steel, { pos: [0.76, 1.55, 0.36], rot: [0.35, 0, -0.2] });

  // --- small head in a grated helm, eyes as embers behind the bars
  b.add('body', cyl(0.24, 0.27, 0.42, 6), I, { pos: [0, 1.42, 0.62] });
  b.add('body', cone(0.25, 0.2, 6), I, { pos: [0, 1.73, 0.62] });
  b.add('body', box(0.05, 0.2, 0.4), PAL.steel, { pos: [0, 1.74, 0.62] });
  for (let i = 0; i < 4; i++) b.add('body', box(0.035, 0.3, 0.04), PAL.steel, { pos: [-0.12 + i * 0.08, 1.4, 0.86] });
  b.addPair('body', () => box(0.07, 0.035, 0.03), 0xff5a20, { pos: [0.08, 1.46, 0.82], glow: 2.4 });

  // --- cage with the captured core
  b.add('cage', box(0.9, 0.08, 0.7), I, { pos: [0, 0.5, 0] });
  b.add('cage', box(0.9, 0.08, 0.7), I, { pos: [0, -0.45, 0] });
  for (const [x, z] of [
    [-0.42, -0.32],
    [0.42, -0.32],
    [-0.42, 0.32],
    [0.42, 0.32],
  ])
    b.add('cage', box(0.07, 0.95, 0.07), I, { pos: [x, 0.02, z] });
  b.add('cage', ico(0.28, 0), PAL.emberLight, { pos: [0, 0.02, 0], glow: 2.6 });
  b.add('cage', ico(0.17, 0), PAL.flame, { pos: [0, 0.02, 0], glow: 3.2 });
  for (let i = 0; i < 5; i++) b.add('cageDoor', box(0.04, 0.9, 0.04), PAL.steel, { pos: [-0.3 + i * 0.15, 0.02, -0.34] });
  b.socket('core', 'cage', [0, 0.02, -0.2]);

  // --- arms: iron upper arm, rust gauntlet with a steel bracer, leather fist
  for (const arm of ['armL', 'armR']) {
    b.add(arm, cyl(0.23, 0.19, 0.72, 6), I, { pos: [0, -0.36, 0] });
    b.add(arm, sphere(0.21, 6, 4), R, { pos: [0, -0.74, 0.02] });
    b.add(arm, cyl(0.25, 0.31, 0.62, 6), R, { pos: [0, -1.04, 0.05] });
    b.add(arm, cyl(0.33, 0.33, 0.1, 6), PAL.steel, { pos: [0, -0.86, 0.05] });
    b.add(arm, box(0.38, 0.3, 0.4), L, { pos: [0, -1.44, 0.08] });
  }
  // smith's hammer: shaft forward, octagonal head with the striking face down, rust bands, an ember rune
  b.add('armR', cyl(0.075, 0.075, 2.3, 6), PAL.woodLight, { pos: [0, -1.45, 0.8], rot: [Math.PI / 2, 0, 0] });
  b.add('armR', cyl(0.4, 0.42, 0.9, 8), I, { pos: [0, -1.45, 1.95], scale: [1.3, 1, 0.82] });
  b.add('armR', cyl(0.44, 0.44, 0.13, 8), R, { pos: [0, -1.2, 1.95], scale: [1.3, 1, 0.82] });
  b.add('armR', cyl(0.44, 0.44, 0.13, 8), R, { pos: [0, -1.7, 1.95], scale: [1.3, 1, 0.82] });
  b.add('armR', box(0.06, 0.34, 0.06), PAL.ember, { pos: [0.53, -1.45, 1.95], glow: 1.4 });
  b.add('armR', box(0.06, 0.34, 0.06), PAL.ember, { pos: [-0.53, -1.45, 1.95], glow: 1.4 });
  b.add('armR', cone(0.12, 0.3, 5), PAL.steel, { pos: [0, -0.86, 1.95] });
  b.socket('hammer', 'armR', [0, -1.45, 1.95]);

  // --- legs: leather thighs, iron knee guards and greaves, heavy boots
  for (const leg of ['legL', 'legR']) {
    b.add(leg, cyl(0.3, 0.25, 0.8, 6), L, { pos: [0, -0.4, 0] });
    b.add(leg, box(0.42, 0.28, 0.24), I, { pos: [0, -0.85, 0.2], rot: [-0.2, 0, 0] });
    b.add(leg, cyl(0.25, 0.3, 0.62, 6), I, { pos: [0, -1.15, 0] });
    b.add(leg, box(0.52, 0.2, 0.74), PAL.charcoal, { pos: [0, -1.46, 0.1] });
    b.add(leg, box(0.54, 0.06, 0.2), R, { pos: [0, -1.36, 0.4] });
  }
  return b.build(makeFigureMaterial({ roughness: 0.7, metalness: 0.35 }), 3.4);
}
