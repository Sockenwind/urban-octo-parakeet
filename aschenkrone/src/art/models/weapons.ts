import type * as THREE from 'three';
import type { WeaponKind } from '../../items/types';
import { FigureBuilder, box, cone, cyl, extrude, octa, sphere } from '../kit';
import { PAL, RARITY_COLOR } from '../palette';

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
      b.add(R, box(0.26, 0.04, 0.05), PAL.brass, { pos: [0, 0, 0.11] });
      b.add(R, box(0.075, 0.018, 0.62), metal, { pos: [0, 0, 0.44] });
      b.add(R, extrude([[-0.0375, 0], [0.0375, 0], [0, 0.12]], 0.018), metal, { pos: [0, 0, 0.75], rot: [Math.PI / 2, 0, 0] });
      if (inlay) b.add(R, box(0.018, 0.022, 0.48), inlayColor, { pos: [0, 0, 0.42], glow: inlay });
      break;
    }
    case 'axe': {
      b.add(R, cyl(0.03, 0.03, 0.95, 6), PAL.woodLight, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.28] });
      b.add(R, extrude([[0, -0.05], [0.24, -0.15], [0.29, 0], [0.24, 0.15], [0, 0.07]], 0.04), metal, {
        pos: [0.02, 0, 0.68],
        rot: [Math.PI / 2, 0, 0],
      });
      b.add(R, box(0.08, 0.07, 0.12), PAL.iron, { pos: [0, 0, 0.68] });
      if (inlay) b.add(R, box(0.03, 0.045, 0.26), inlayColor, { pos: [0.27, 0, 0.68], glow: inlay });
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
      b.add(R, box(0.42, 0.22, 0.24), metal, { pos: [0, 0, 1.08] });
      b.add(R, box(0.46, 0.06, 0.28), PAL.iron, { pos: [0, 0, 1.08] });
      b.add(R, cone(0.06, 0.16, 4), PAL.iron, { pos: [0, 0, 1.25], rot: [Math.PI / 2, 0, 0] });
      if (inlay) b.add(R, box(0.44, 0.025, 0.1), inlayColor, { pos: [0, 0.12, 1.08], glow: inlay });
      break;
    }
  }
  return b.buildStatic();
}
