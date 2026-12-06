import * as THREE from 'three';
import { makeFigureMaterial } from '../figureMaterial';
import { FigureBuilder, box, cone, cyl, sphere, type Rig } from '../kit';
import { PAL } from '../palette';
import { DEFAULT_SHIELD, buildShieldGeometry, type ShieldLook } from './shields';

const CAPE = 0x4a1616;
const TABARD = 0x5a1c18;

/** The Aschenritter: plate, shield, cape and the soul-lantern on the belt. Faces +z. `shield: null` leaves the arm bare. */
export function buildHero(shield: ShieldLook | null = DEFAULT_SHIELD): Rig {
  const b = new FigureBuilder();
  b.joint('body', 'root', [0, 0.95, 0]);
  b.joint('legL', 'root', [-0.13, 0.95, 0]);
  b.joint('legR', 'root', [0.13, 0.95, 0]);
  b.joint('armL', 'body', [-0.37, 0.56, 0]);
  b.joint('armR', 'body', [0.37, 0.56, 0]);

  // --- body (origin at hip)
  b.add('body', box(0.44, 0.16, 0.28), PAL.leather, { pos: [0, 0.02, 0] });
  b.add('body', box(0.1, 0.1, 0.04), PAL.brass, { pos: [0, 0.02, 0.15] });
  b.add('body', cyl(0.21, 0.29, 0.34, 6), TABARD, { pos: [0, -0.17, 0] });
  b.add('body', cyl(0.31, 0.23, 0.56, 7), PAL.steel, { pos: [0, 0.36, 0] });
  b.add('body', box(0.09, 0.42, 0.07), PAL.steelLight, { pos: [0, 0.37, 0.25] });
  b.add('body', box(0.3, 0.06, 0.05), PAL.steelLight, { pos: [0, 0.22, 0.24] });
  // dark pauldrons: they face the lantern light straight above, and light steel burnt out to a white blob
  b.addPair('body', () => sphere(0.2, 6, 4), PAL.iron, { pos: [0.33, 0.58, 0], scale: [1.25, 0.82, 1.15] });
  b.addPair('body', () => box(0.06, 0.05, 0.3), PAL.brass, { pos: [0.4, 0.6, 0], rot: [0, 0, -0.5] });
  b.add('body', cyl(0.13, 0.16, 0.1, 6), PAL.iron, { pos: [0, 0.68, 0] });
  // helm
  b.add('body', cyl(0.155, 0.175, 0.3, 6), PAL.iron, { pos: [0, 0.86, 0] });
  b.add('body', cone(0.165, 0.16, 6), PAL.iron, { pos: [0, 1.09, 0] });
  b.add('body', box(0.035, 0.07, 0.3), PAL.steelLight, { pos: [0, 1.06, 0] });
  b.add('body', box(0.21, 0.032, 0.05), PAL.ember, { pos: [0, 0.88, 0.15], glow: 1.6 });
  b.add('body', box(0.03, 0.12, 0.05), PAL.iron, { pos: [0, 0.81, 0.165] });
  // cape
  b.add('body', box(0.52, 0.92, 0.04), CAPE, { pos: [0, 0.12, -0.22], rot: [0.14, 0, 0] });
  b.add('body', box(0.56, 0.08, 0.06), CAPE, { pos: [0, 0.6, -0.19] });
  // soul lantern on the belt
  b.add('body', box(0.025, 0.12, 0.025), PAL.iron, { pos: [0.27, -0.06, 0.13] });
  b.add('body', box(0.12, 0.15, 0.12), PAL.brass, { pos: [0.27, -0.19, 0.13] });
  b.add('body', cone(0.09, 0.07, 4), PAL.brass, { pos: [0.27, -0.08, 0.13], rot: [0, Math.PI / 4, 0] });
  b.add('body', sphere(0.05, 5, 3), PAL.flame, { pos: [0.27, -0.19, 0.13], glow: 3 });
  b.socket('light', 'body', [0.27, -0.19, 0.2]);

  // --- legs (origin at hip joint)
  for (const leg of ['legL', 'legR']) {
    b.add(leg, box(0.17, 0.46, 0.2), PAL.leather, { pos: [0, -0.24, 0] });
    b.add(leg, box(0.18, 0.12, 0.08), PAL.steel, { pos: [0, -0.5, 0.08] });
    b.add(leg, box(0.15, 0.36, 0.18), PAL.iron, { pos: [0, -0.7, 0] });
    b.add(leg, box(0.17, 0.13, 0.3), PAL.leather, { pos: [0, -0.885, 0.05] });
  }

  // --- arms (origin at shoulder)
  for (const arm of ['armL', 'armR']) {
    b.add(arm, box(0.13, 0.32, 0.14), PAL.steel, { pos: [0, -0.17, 0] });
    b.add(arm, sphere(0.08, 5, 3), PAL.steelLight, { pos: [0, -0.34, 0] });
    b.add(arm, box(0.145, 0.28, 0.155), PAL.iron, { pos: [0, -0.48, 0] });
    b.add(arm, box(0.1, 0.1, 0.12), PAL.leather, { pos: [0, -0.66, 0.01] });
  }
  // the shield hangs on the left forearm – its own mesh, so it can change or go (two-handed weapons)
  b.socket('shield', 'armL', [-0.12, -0.45, 0.06]);
  b.socket('hand', 'armR', [0, -0.66, 0.03]);

  const rig = b.build(makeFigureMaterial({ metalness: 0.35, roughness: 0.6 }), 1.95);
  // The model is authored facing +z with the weapon arm at +x – which is the knight's
  // LEFT side. Mirroring puts the weapon in the right hand and the shield on the left arm;
  // poses and the weapon socket are mirrored with it.
  rig.root.scale.x = -1;
  if (shield) rig.sockets.shield.add(new THREE.Mesh(buildShieldGeometry(shield), rig.material));
  return rig;
}
