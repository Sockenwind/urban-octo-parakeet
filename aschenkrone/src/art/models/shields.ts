import type * as THREE from 'three';
import type { ShieldKind } from '../../items/types';
import { FigureBuilder, box, cyl, extrude, octa, sphere } from '../kit';
import { PAL, RARITY_COLOR } from '../palette';

/**
 * Shield space: the centre sits on the left forearm (socket `shield`), the face looks out along -x,
 * the arm runs along y. Round shields are small, kite shields long and pointed, tower shields tall slabs.
 */
export type ShieldLook = { kind: ShieldKind; tint: number; rarity: keyof typeof RARITY_COLOR };

/** The knight's old wooden shield (intro, gallery). */
export const DEFAULT_SHIELD: ShieldLook = { kind: 'round', tint: PAL.woodLight, rarity: 'common' };

// outline in the shield plane (u across, v along the arm); the extrusion depth becomes the thickness along x
const KITE: [number, number][] = [[0, 0.3], [0.22, 0.24], [0.21, -0.04], [0, -0.44], [-0.21, -0.04], [-0.22, 0.24]];
const toFace: [number, number, number] = [0, Math.PI / 2, 0];

export function buildShieldGeometry(look: ShieldLook): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const R = 'root';
  // the old shield's ember strip on plain wood; gems of the rarity's colour on better ones
  const inlay = look.rarity === 'common' ? PAL.ember : RARITY_COLOR[look.rarity];
  const glow = look.rarity === 'common' ? 0.5 : look.rarity === 'unique' ? 2.2 : 1.2;
  switch (look.kind) {
    case 'round':
      b.add(R, cyl(0.3, 0.3, 0.05, 6), PAL.iron, { rot: [0, 0, Math.PI / 2] });
      b.add(R, cyl(0.26, 0.26, 0.06, 6), look.tint, { pos: [-0.015, 0, 0], rot: [0, 0, Math.PI / 2] });
      b.add(R, sphere(0.07, 5, 3), PAL.brass, { pos: [-0.05, 0, 0] });
      b.add(R, box(0.02, 0.4, 0.06), inlay, { pos: [-0.048, 0, 0], glow });
      break;
    case 'kite':
      b.add(R, extrude(KITE, 0.05), PAL.iron, { rot: toFace });
      b.add(R, extrude(KITE.map(([u, v]) => [u * 0.84, v * 0.86 - 0.01]), 0.06), look.tint, { pos: [-0.015, 0, 0], rot: toFace });
      b.add(R, box(0.02, 0.05, 0.36), PAL.iron, { pos: [-0.05, 0.12, 0] });
      b.add(R, sphere(0.06, 5, 3), PAL.brass, { pos: [-0.055, 0.12, 0] });
      b.add(R, box(0.02, 0.5, 0.05), inlay, { pos: [-0.05, -0.06, 0], glow });
      break;
    case 'tower':
      b.add(R, box(0.05, 0.86, 0.5), PAL.iron);
      b.add(R, box(0.06, 0.78, 0.42), look.tint, { pos: [-0.015, 0, 0] });
      for (const y of [-0.24, 0.24]) b.add(R, box(0.02, 0.06, 0.46), PAL.iron, { pos: [-0.05, y, 0] });
      b.add(R, sphere(0.07, 5, 3), PAL.brass, { pos: [-0.055, 0, 0] });
      b.add(R, box(0.02, 0.36, 0.05), inlay, { pos: [-0.05, 0, 0], glow });
      break;
  }
  return b.buildStatic();
}

export type PrismLook = { tint: number; rarity: keyof typeof RARITY_COLOR };

/** `c` with every channel scaled by `k`. */
const shade = (c: number, k: number) => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** The weaver's prism hovers beside the left forearm (socket `shield`): a three-sided glass rod in a brass cradle. */
export function buildPrismGeometry(look: PrismLook): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const R = 'root';
  const glow = look.rarity === 'common' ? 0.2 : look.rarity === 'unique' ? 1.2 : 0.55;
  b.add(R, box(0.03, 0.16, 0.08), PAL.leather, { pos: [0.02, 0, 0] });
  b.add(R, cyl(0.035, 0.035, 0.04, 6), PAL.brass, { pos: [-0.06, 0, 0], rot: [0, 0, Math.PI / 2] });
  // the glass a shade darker than the item's tint: lit by the lantern right beside it, it would read as paper
  b.add(R, cyl(0.1, 0.1, 0.3, 3), shade(look.tint, 0.5), { pos: [-0.17, 0.02, 0], glow });
  b.add(R, octa(0.05), look.rarity === 'common' ? PAL.sunlight : RARITY_COLOR[look.rarity], { pos: [-0.17, 0.2, 0], scale: [1, 1.4, 1], glow: glow + 0.3 });
  return b.buildStatic();
}

/** One of the three glass prisms of Prismenkranz that circle the weaver. */
export function buildWreathPrismGeometry(): THREE.BufferGeometry {
  const b = new FigureBuilder();
  b.add('root', cyl(0.13, 0.13, 0.42, 3), PAL.prismGlass, { glow: 0.9 });
  b.add('root', octa(0.06), PAL.sunlight, { pos: [0, 0.27, 0], scale: [1, 1.5, 1], glow: 1.4 });
  b.add('root', octa(0.06), PAL.sunlight, { pos: [0, -0.27, 0], scale: [1, 1.5, 1], glow: 1.4 });
  return b.buildStatic();
}
