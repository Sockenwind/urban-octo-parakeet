import * as THREE from 'three';
import type { WeaponKind } from '../../items/types';
import { FigureBuilder, box, cone, cyl, extrude, octa, sphere } from '../kit';
import { PAL, RARITY_COLOR } from '../palette';

/**
 * Weapon space: grip at the origin, haft/blade along +z. The hand socket tilts the weapon
 * so that during the overhead chop the leading side is weapon -y: edges and striking faces
 * point there, the flat of a blade lies in the x plane.
 */
const toEdge = (() => {
  // outline x → -y (edge), outline y → +z (along the haft), extrusion depth → -x (thickness)
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
  const e = new THREE.Euler().setFromRotationMatrix(m);
  return [e.x, e.y, e.z] as [number, number, number];
})();

export type WeaponLook = { kind: WeaponKind; tint: number; rarity: keyof typeof RARITY_COLOR };

/** Weapon geometry in hand space: grip at the origin, blade/head along +z. */
export function buildWeaponGeometry(look: WeaponLook): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const inlay = look.rarity === 'common' ? 0 : look.rarity === 'unique' ? 2.2 : 1.2;
  const inlayColor = RARITY_COLOR[look.rarity];
  const metal = look.tint;
  const R = 'root';
  switch (look.kind) {
    case 'shortsword': {
      b.add(R, cyl(0.028, 0.03, 0.2, 6), PAL.leather, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0] });
      b.add(R, sphere(0.045, 5, 3), PAL.brass, { pos: [0, 0, -0.12] });
      b.add(R, box(0.05, 0.26, 0.04), PAL.brass, { pos: [0, 0, 0.11] });
      b.add(R, box(0.018, 0.075, 0.62), metal, { pos: [0, 0, 0.44] });
      b.add(R, cone(0.053, 0.13, 4), metal, { pos: [0, 0, 0.815], rot: [Math.PI / 2, 0, 0], scale: [0.34, 1, 1] });
      if (inlay) b.add(R, box(0.022, 0.018, 0.48), inlayColor, { pos: [0, 0, 0.42], glow: inlay });
      break;
    }
    case 'axe': {
      b.add(R, cyl(0.03, 0.03, 0.95, 6), PAL.woodLight, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.28] });
      // blade points to -y (the chopping direction), a small spike to the back (+y)
      b.add(R, extrude([[0, -0.05], [0.24, -0.15], [0.29, 0], [0.24, 0.15], [0, 0.07]], 0.04), metal, { pos: [0, -0.02, 0.68], rot: toEdge });
      b.add(R, cone(0.035, 0.12, 4), PAL.iron, { pos: [0, 0.08, 0.68], rot: [0, 0, 0] });
      b.add(R, box(0.07, 0.08, 0.12), PAL.iron, { pos: [0, 0, 0.68] });
      if (inlay) b.add(R, box(0.045, 0.03, 0.26), inlayColor, { pos: [0, -0.27, 0.68], glow: inlay });
      break;
    }
    case 'mace': {
      b.add(R, cyl(0.03, 0.032, 0.7, 6), PAL.leather, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.18] });
      b.add(R, octa(0.13), metal, { pos: [0, 0, 0.6], scale: [1, 1, 1.3] });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        b.add(R, box(0.03, 0.2, 0.22), PAL.iron, { pos: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.6], rot: [0, 0, a] });
      }
      if (inlay) b.add(R, sphere(0.05, 5, 3), inlayColor, { pos: [0, 0, 0.78], glow: inlay });
      break;
    }
    case 'hammer': {
      b.add(R, cyl(0.035, 0.035, 1.35, 6), PAL.woodLight, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.42] });
      // head across the haft in the swing plane: striking face at -y, spike at +y
      b.add(R, box(0.24, 0.42, 0.24), metal, { pos: [0, -0.04, 1.08] });
      b.add(R, box(0.28, 0.06, 0.28), PAL.iron, { pos: [0, -0.04, 1.08] });
      b.add(R, box(0.26, 0.04, 0.26), PAL.steelLight, { pos: [0, -0.26, 1.08] });
      b.add(R, cone(0.07, 0.2, 4), PAL.iron, { pos: [0, 0.26, 1.08] });
      if (inlay) b.add(R, box(0.02, 0.4, 0.1), inlayColor, { pos: [0.125, -0.04, 1.08], glow: inlay });
      break;
    }
    case 'rod':
    case 'staff': {
      // the weaver's focus: a slim haft, a brass collar and a crystal that holds the light
      const long = look.kind === 'staff';
      const len = long ? 1.35 : 0.85;
      b.add(R, cyl(0.022, 0.03, len, 6), metal, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, len / 2 - 0.15] });
      b.add(R, cyl(0.036, 0.036, 0.16, 6), PAL.leather, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0] });
      const tip = len - 0.15;
      b.add(R, cyl(0.04, 0.03, 0.06, 6), PAL.brass, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, tip] });
      if (long) for (const s of [-1, 1]) b.add(R, box(0.02, 0.02, 0.2), PAL.brass, { pos: [0, s * 0.055, tip + 0.1], rot: [s * 0.35, 0, 0] });
      b.add(R, octa(long ? 0.075 : 0.05), PAL.prismGlass, { pos: [0, 0, tip + (long ? 0.13 : 0.08)], scale: [0.8, 0.8, 1.5], glow: 0.8 });
      if (inlay) b.add(R, box(0.012, 0.012, len * 0.4), inlayColor, { pos: [0, -0.026, len * 0.4], glow: inlay });
      break;
    }
  }
  return b.buildStatic();
}
