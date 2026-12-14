import { ico, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, hash3, prism, ring, slab, type Field, type Vec } from '../sdf';
import { drawn, zig } from './coreSculpt';

// Der Erloschene, boss of act 3, sculpted. Faces +z. The crown is a joint of its own: it hovers over his head.

const ROBE = PAL.ash;
const ROBE_DARK = PAL.charcoal;
const PLATE = PAL.obsidian;
const SHEEN = PAL.obsidianSheen;
/** the crown: grey ash metal, the last glow in its rays */
const CROWN = PAL.ashLight;

function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0, 0]);
  f.joint('armL', 'body', [-0.92, 2.68, 0.05]);
  f.joint('armR', 'body', [0.92, 2.68, 0.05]);
  f.joint('crown', 'body', [0, 3.74, 0.0]);
  f.socket('core', 'body', [0, 2.3, 0.5]);
  f.socket('hand', 'armR', [0.1, -1.55, 0.25]);
  return f;
}

/**
 * Der Erloschene: the king the sun went out in, four metres of him. A robe of ash falls to the floor in a ragged hem;
 * over it a broad breast of obsidian with a hollow in it where a sun once burned, black inside, its rim still faintly
 * warm and cracks of violet running out of it. Shards of black glass stand from his shoulders and from the collar
 * behind his narrow helm; two dim slits of glut for eyes. Long arms in hanging sleeves end in claws of glass. Tatters
 * of a mantle trail behind. Over his head hovers the Aschenkrone: a ring of grey ash metal with jagged rays, the last
 * glow in their tips.
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  // the robe: a faceted bell falling from the waist to the floor, its hem torn into teeth
  const robe = prism([0, 0, 0], [0, 1.95, 0.02], 0.86, 0.48, 9, 0.17);
  const hem: Field = (x, y, z) => Math.max(robe(x, y, z), 0.03 + 0.2 * zig((Math.atan2(z, x) / Math.PI) * 4.5) - y);
  hem.bound = robe.bound;
  f.add(hem, { ...B, color: ROBE, blend: 0 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 9;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    f.add(cone([sx * 0.46, 1.85, sz * 0.46], [sx * 0.84, 0.2 + 0.1 * hash3(i, 1, 4), sz * 0.84], 0.06, 0.12), { ...B, color: i % 2 ? ROBE_DARK : ROBE, blend: 0.07 });
  }
  // soot along the hem
  f.paint((_x, y) => y - 0.32, ROBE_DARK);
  // the breast: a broad, faceted plate of obsidian narrowing to a flat yoke over the shoulders
  f.add(prism([0, 1.82, 0.02], [0, 2.55, 0], 0.5, 0.7, 8, 0.2), { ...B, color: PLATE, blend: 0.12 });
  f.add(prism([0, 2.5, 0], [0, 2.78, -0.02], 0.7, 0.36, 8, 0.2), { ...B, color: PLATE, blend: 0.06 });
  f.add(slab([0, 1.86, 0.02], [0.5, 0.07, 0.46], 0.03), { ...B, color: SHEEN, blend: 0.03 });
  // the hollow where his sun was: black inside, a warm rim, violet cracks running out
  f.cut(ellipsoid([0, 2.3, 0.7], [0.26, 0.26, 0.28]), { bone: 'body', blend: 0.03 });
  f.paint(ellipsoid([0, 2.3, 0.58], [0.25, 0.25, 0.26]), PAL.void);
  f.add(ring([0, 2.3, 0.6], 0.29, 0.05, [Math.PI / 2, 0, 0]), { ...B, color: PAL.slag, blend: 0.03 });
  f.paint(ring([0, 2.3, 0.6], 0.27, 0.04, [Math.PI / 2, 0, 0]), PAL.emberDeep, 0.6);
  const cracks: [number, number][][] = [
    [[0.3, 2.42], [0.46, 2.56], [0.6, 2.54]],
    [[-0.3, 2.36], [-0.5, 2.46], [-0.6, 2.62]],
    [[0.22, 2.08], [0.34, 1.96], [0.32, 1.86]],
    [[-0.2, 2.06], [-0.3, 1.94]],
  ];
  for (const c of cracks) f.paint(drawn(c, 0.025, 0.3), PAL.shadowMagic, 1.0);
  // pauldrons of layered plates, shards standing from them
  for (const s of [-1, 1]) {
    f.add(slab([0.74 * s, 2.74, 0], [0.26, 0.06, 0.3], 0.03, [0, 0, -0.42 * s]), { ...B, color: PLATE, blend: 0.03 });
    f.add(slab([0.9 * s, 2.58, 0], [0.22, 0.06, 0.28], 0.03, [0, 0, -0.62 * s]), { ...B, color: SHEEN, blend: 0.03 });
    const shards: [Vec, Vec, number][] = [
      [[0.82, 2.86, 0.02], [1.1, 3.5, -0.12], 0.1],
      [[0.98, 2.8, -0.1], [1.32, 3.24, -0.22], 0.08],
      [[0.66, 2.9, -0.12], [0.8, 3.36, -0.3], 0.07],
    ];
    for (const [a, b, r] of shards) f.spike('body', [a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], r, SHEEN, { sides: 4 });
  }
  // the collar of black glass behind the helm
  for (let i = -2; i <= 2; i++) f.spike('body', [0.17 * i, 2.74, -0.2], [0.27 * i, 3.3 - Math.abs(i) * 0.08, -0.36], 0.075, PLATE, { sides: 4 });
  // a long neck and the narrow helm, a mask of pale ash on it with two dim slits of glut
  f.add(cone([0, 2.74, -0.02], [0, 3.1, 0.02], 0.15, 0.11), { ...B, color: ROBE_DARK, blend: 0.05 });
  f.add(prism([0, 3.0, 0.02], [0, 3.52, -0.02], 0.17, 0.12, 6, 0.26), { ...B, color: PLATE, blend: 0.05 });
  f.add(slab([0, 3.2, 0.15], [0.13, 0.18, 0.05], 0.03), { ...B, color: PAL.ash, blend: 0.03 });
  for (const s of [-1, 1]) f.paint(slab([0.06 * s, 3.27, 0.22], [0.045, 0.025, 0.1], 0.01), PAL.emberDeep, 0.6);
  f.paint(slab([0, 3.08, 0.22], [0.012, 0.07, 0.1], 0.005), PAL.void);
  // tatters of a mantle trailing behind
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.28;
    f.add(prism([x, 2.7, -0.32], [x * 1.4, 0.3 + 0.35 * hash3(i, 2, 5), -0.72], 0.13, 0.012, 5), { ...B, color: i % 2 ? ROBE : ROBE_DARK, blend: 0.05 });
  }
  // long arms in hanging sleeves, claws of black glass
  for (const s of [-1, 1]) {
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.92 * s;
    f.add(ball([x, 2.66, 0.05], 0.17), { ...A, color: ROBE_DARK, blend: 0 });
    f.add(prism([x, 2.62, 0.05], [x + 0.08 * s, 1.95, 0.12], 0.15, 0.12, 6), { ...A, color: ROBE_DARK, blend: 0.04 });
    f.add(prism([x + 0.02 * s, 2.3, 0.04], [x + 0.1 * s, 1.72, -0.02], 0.19, 0.27, 6, 0.3), { ...A, color: ROBE, blend: 0.05 });
    f.add(prism([x + 0.08 * s, 1.95, 0.12], [x + 0.1 * s, 1.24, 0.26], 0.12, 0.09, 6), { ...A, color: PLATE, blend: 0.04 });
    f.add(slab([x + 0.1 * s, 1.15, 0.28], [0.1, 0.1, 0.07], 0.03), { ...A, color: PLATE, blend: 0.03 });
    for (const dx of [-0.07, -0.025, 0.025, 0.07])
      f.spike(arm, [x + 0.1 * s + dx, 1.08, 0.3], [x + 0.1 * s + dx * 1.6, 0.7 + Math.abs(dx), 0.44], 0.035, SHEEN, { sides: 4 });
  }
  // the Aschenkrone, hovering: a ring with jagged rays, long and short, the long ones glowing at the tip
  f.part('crown', torus(0.24, 0.045, 3, 12), CROWN, { rot: [Math.PI / 2, 0, 0] });
  const c = f.world('crown');
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const long = i % 2 === 0;
    const h = long ? 0.32 + 0.06 * hash3(i, 7, 1) : 0.16;
    const tip: Vec = [sx * (long ? 0.34 : 0.3), h, sz * (long ? 0.34 : 0.3)];
    f.spike('crown', [c[0] + sx * 0.24, c[1], c[2] + sz * 0.24], [c[0] + tip[0], c[1] + tip[1], c[2] + tip[2]], long ? 0.05 : 0.04, CROWN, { sides: 3 });
    if (long) f.part('crown', ico(0.035, 0), PAL.emberLight, { pos: tip, glow: 1.2 });
  }
}

export const ERLOSCHENER: FigureSpec = {
  skeleton,
  sculpt,
  mesh: { cell: 0.038, min: [-1.4, 0, -1.0], max: [1.4, 3.6, 0.95], tol: 0.014 },
  material: { roughness: 0.7, metalness: 0.15 },
  height: 4.0,
};
