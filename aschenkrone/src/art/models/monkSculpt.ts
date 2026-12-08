import * as THREE from 'three';
import { makeFigureMaterial } from '../figureMaterial';
import { cone as spike, cyl, lathe, type Rig, type V3 } from '../kit';
import { PAL } from '../palette';
import { SculptFigure } from '../sculpt';
import { ball, cone, ellipsoid, prism, ring, type Field, type Vec } from '../sdf';

/** Triangle wave 0..1 with period 1 (ragged hems). */
const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

const HOOD = 0x2a201f;

function skeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0, 0]);
  f.joint('armL', 'body', [-0.27, 1.22, 0.02]);
  f.joint('armR', 'body', [0.27, 1.22, 0.02]);
  f.socket('hand', 'armR', [0, -0.55, 0.08]);
  CANDLES.forEach((c, i) => f.socket('flame' + i, 'body', candleTop(c, 0.06)));
  return f;
}

/** Candles stuck in a mound of wax on the hood: [base, height, radius, tilt]. */
const CANDLES: [V3, number, number, V3][] = [
  [[0.0, 1.66, 0.04], 0.26, 0.042, [0.08, 0, 0.06]],
  [[0.1, 1.64, 0.08], 0.16, 0.036, [0.25, 0, -0.35]],
  [[-0.1, 1.63, 0.1], 0.11, 0.032, [0.3, 0, 0.4]],
];

/** Where a tilted candle's top sits. */
function candleTop([base, h, , tilt]: (typeof CANDLES)[number], extra = 0): V3 {
  const up = new THREE.Vector3(0, h + extra, 0).applyEuler(new THREE.Euler(...tilt));
  return [base[0] + up.x, base[1] + up.y, base[2] + up.z];
}

/** A wax drip running down from `a` to `b`, ending in a drop. */
function drip(f: SculptFigure, a: Vec, b: Vec, r: number): void {
  f.add(cone(a, b, r, r * 0.55), { bone: 'body', color: PAL.waxDeep, blend: 0.025 });
  f.add(ball(b, r * 0.85), { bone: 'body', color: PAL.waxDeep, blend: 0.015 });
}

/**
 * A hunched monk: a faceted habit whose facets fall like folds, a ragged hem, a mozzetta collar, a pointed hood
 * over a melted wax face, candles burning down into the hood. No glowing eyes – the flames give him away in the dark.
 */
function sculpt(f: SculptFigure): void {
  const B = { bone: 'body' };
  const bell = prism([0, 0.0, -0.02], [0, 0.86, 0.05], 0.4, 0.23, 11, 0.15);
  const robe: Field = (x, y, z) => Math.max(bell(x, y, z), 0.03 + 0.045 * zig(Math.atan2(x, z) * 1.6 + 0.2) - y);
  robe.bound = bell.bound;
  f.add(robe, { ...B, color: PAL.robe, blend: 0 });
  f.add(prism([0, 0.72, 0.02], [0, 1.2, 0.12], 0.26, 0.22, 9, 0.1), { ...B, color: PAL.robe, blend: 0.06 });
  f.add(ellipsoid([0, 1.13, -0.08], [0.22, 0.2, 0.19]), { ...B, color: PAL.robe, blend: 0.1 });
  // rope belt with a hanging end and knot
  f.add(ring([0, 0.86, 0.05], 0.262, 0.021, [0.12, 0, 0]), { ...B, color: PAL.woodLight, blend: 0.004 });
  f.add(cone([0.14, 0.83, 0.28], [0.19, 0.52, 0.34], 0.021, 0.016), { ...B, color: PAL.woodLight, blend: 0.015 });
  f.add(ball([0.19, 0.5, 0.345], 0.03), { ...B, color: PAL.woodLight, blend: 0.01 });
  // mozzetta: a short faceted collar cape over the shoulders
  f.add(prism([0, 1.36, 0.1], [0, 1.16, 0.08], 0.17, 0.33, 9, 0.2), { ...B, color: HOOD, blend: 0.02 });
  // the hood: a pointed cowl leaning back, with a deep opening towards the front
  f.add(prism([0, 1.27, 0.12], [0, 1.74, -0.2], 0.205, 0.004, 7, 0.22), { ...B, color: HOOD, blend: 0.04 });
  f.add(ellipsoid([0, 1.42, 0.17], [0.17, 0.17, 0.17], [0.3, 0, 0]), { ...B, color: HOOD, blend: 0.06 });
  // the mound of wax the candles stand in
  f.add(ellipsoid([0.0, 1.58, 0.05], [0.14, 0.05, 0.13], [0.35, 0, 0]), { ...B, color: PAL.waxDeep, blend: 0.04 });
  f.cut(ellipsoid([0, 1.37, 0.35], [0.13, 0.16, 0.14], [0.45, 0, 0]), { bone: 'body', blend: 0.02 });
  // inside: a pale face of melted wax with sunken eyes
  // the pale wax catches the candlelight and stays readable in the hood's shadow; the eye holes stay dark
  f.add(ellipsoid([0, 1.37, 0.235], [0.078, 0.1, 0.06], [0.4, 0, 0]), { ...B, color: PAL.waxOld, glow: 0.14, blend: 0 });
  f.cut(ball([0.032, 1.395, 0.29], 0.022), { bone: 'body', blend: 0.012 });
  f.cut(ball([-0.03, 1.39, 0.288], 0.02), { bone: 'body', blend: 0.012 });
  f.paint(ball([0.032, 1.395, 0.29], 0.03), PAL.charcoal);
  f.paint(ball([-0.03, 1.39, 0.288], 0.028), PAL.charcoal);
  f.add(cone([0.01, 1.3, 0.26], [0.02, 1.2, 0.285], 0.02, 0.012), { ...B, color: PAL.waxOld, glow: 0.14, blend: 0.015 });
  // wax running down the hood, over the brim and the shoulders
  drip(f, [0.12, 1.58, 0.08], [0.18, 1.43, 0.15], 0.027);
  drip(f, [-0.1, 1.57, 0.1], [-0.17, 1.38, 0.18], 0.025);
  drip(f, [0.05, 1.58, -0.04], [0.1, 1.36, -0.14], 0.027);
  drip(f, [0.0, 1.57, 0.16], [0.04, 1.5, 0.31], 0.021);
  drip(f, [0.17, 1.38, 0.14], [0.27, 1.25, 0.17], 0.02);
  drip(f, [-0.13, 1.46, -0.05], [-0.22, 1.27, -0.1], 0.021);

  // candles and their flames (hard parts; the flames are sockets for the flicker lights)
  CANDLES.forEach((c) => {
    const [, h, r, tilt] = c;
    f.part('body', cyl(r * 0.92, r, h, 6), PAL.waxOld, { pos: candleTop(c, -h / 2), rot: tilt });
    f.part('body', spike(r * 0.6, 0.085, 4), PAL.flame, { pos: candleTop(c, 0.045), rot: tilt, glow: 1.6 });
  });

  // faceted sleeves that widen towards bony hands; the right one carries an ember bowl
  for (const s of [1, -1]) {
    const A = { bone: s > 0 ? 'armR' : 'armL' };
    const x = 0.27 * s;
    f.add(prism([x, 1.25, 0.02], [x + 0.02 * s, 0.83, 0.09], 0.08, 0.125, 7, 0.3), { ...A, color: PAL.robe, blend: 0.03 });
    f.cut(prism([x + 0.02 * s, 0.9, 0.085], [x + 0.02 * s, 0.78, 0.1], 0.08, 0.1, 7, 0.3), { ...A, blend: 0.01 });
    f.add(cone([x + 0.02 * s, 0.88, 0.09], [x + 0.02 * s, 0.72, 0.11], 0.034, 0.028), { ...A, color: PAL.bone, blend: 0.01 });
    for (const dx of [-0.024, 0.0, 0.024]) f.add(cone([x + 0.02 * s + dx, 0.72, 0.11], [x + 0.02 * s + dx * 1.3, 0.62, 0.145], 0.016, 0.01), { ...A, color: PAL.bone, blend: 0.012 });
  }
  f.part('armR', lathe([[0.0, -0.05], [0.07, -0.04], [0.085, 0.02], [0.06, 0.03], [0.0, 0.0]], 7), PAL.iron, { pos: [0.02, -0.57, 0.1] });
  f.part('armR', sphere5(), PAL.ember, { pos: [0.02, -0.545, 0.1], glow: 2.5 });
}

const sphere5 = () => new THREE.SphereGeometry(0.05, 5, 3);

let geometry: THREE.BufferGeometry | null = null;

/** The Kerzenmönch, sculpted (probe, ENTSCHEIDUNGEN 67). Same joints and sockets as `buildKerzenmoench`. */
export function buildKerzenmoenchSculpt(): Rig {
  const f = skeleton();
  if (!geometry) {
    sculpt(f);
    geometry = f.geometry({ cell: 0.03, min: [-0.52, -0.02, -0.52], max: [0.52, 1.9, 0.56], tol: 0.008 });
  }
  return f.rig(geometry, makeFigureMaterial({ roughness: 0.95, metalness: 0 }), 1.75);
}
