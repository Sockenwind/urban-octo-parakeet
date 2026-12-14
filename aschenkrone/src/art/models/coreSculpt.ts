import * as THREE from 'three';
import { box, cyl, cone as spikeGeo, extrude, octa, sphere, torus } from '../kit';
import { PAL } from '../palette';
import { SculptFigure, type FigureSpec } from '../sculpt';
import { ball, cone, ellipsoid, hash3, prism, slab, type Field, type Vec } from '../sdf';
import { HERO, knight, knightSkeleton, type KnightLook } from './heroSculpt';

// The enemies of the core (act 3), sculpted. All face +z; joints and sockets as the animation expects them.

/** Triangle wave 0..1 with period 1 (ragged hems). */
export const zig = (v: number) => Math.abs(v - Math.round(v)) * 2;

/**
 * A line drawn onto the figure as seen from the front (`side` 1) or the back (-1): the faces turned that way whose
 * centre lies within `w` of the polyline in x/y. For cracks across several plates at once.
 */
export function drawn(pts: [number, number][], w: number, zMin: number, side = 1): Field {
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const bx = pts[i][0] - ax;
      const by = pts[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)));
      d = Math.min(d, Math.hypot(x - ax - bx * t, y - ay - by * t));
    }
    return Math.max(d - w, zMin - z * side);
  };
}

// ------------------------------------------------------------------------------------------------ Gefallener

/** A lantern bearer who went down before the hero: the same harness, blackened, ash on it, the light gone violet. */
const FALLEN_LOOK: KnightLook = {
  plate: 0x4a4550,
  dark: 0x27232b,
  strap: 0x2a201c,
  eye: PAL.shadowMagic,
  eyeGlow: 1.8,
  tabard: 0x2e2222,
  cape: 0x221c20,
  brass: 0x4d3523,
  flame: PAL.shadowMagic,
  flameGlow: 2.4,
  hem: 0.55,
  fray: 0.2,
};
const BLADE = 0x3a3840;
const SHIELD_FACE = 0x2a2228;
const KITE: [number, number][] = [[0, 0.3], [0.22, 0.24], [0.21, -0.04], [0, -0.44], [-0.21, -0.04], [-0.22, 0.24]];
/** how the hero's sword sits in the hand (actorViews): blade along +z, tipped down and forward */
const GRIP = Math.PI / 2 - 0.75;

/** A piece of the sword in weapon space (grip at the origin, blade along +z), turned into the hand's frame. */
function sword(g: THREE.BufferGeometry, z: number): THREE.BufferGeometry {
  g.translate(0, 0, z);
  g.rotateX(GRIP);
  return g;
}

/**
 * Gefallener Aschenritter: the hero's own figure gone wrong. Blackened plate with grey ash on the shoulders and the
 * helm, violet cracks over the breastplate, the cape rotted short, the lantern at the belt burning violet. He keeps
 * his kite shield with the dead sun on it and a long sword with a violet fuller: a mirror the player recognises.
 */
function gefallener(f: SculptFigure): void {
  knight(f, FALLEN_LOOK);
  // ash settled on the helm, the gorget and the pauldrons
  f.paint(ball([0, 2.02, -0.09], 0.11), PAL.ashLight);
  f.paint(ellipsoid([0, 1.66, 0], [0.16, 0.05, 0.16]), PAL.ash);
  for (const s of [1, -1]) f.paint(ellipsoid([0.5 * s, 1.72, 0], [0.13, 0.08, 0.2]), PAL.ashLight);
  // the cracks the void shows through
  f.paint(drawn([[0.05, 1.5], [0.02, 1.4], [0.08, 1.3], [0.04, 1.19], [0.07, 1.08]], 0.014, 0.1), PAL.shadowMagic, 1.3);
  f.paint(drawn([[-0.11, 1.44], [-0.06, 1.35], [-0.12, 1.25]], 0.012, 0.1), PAL.shadowMagic, 1.1);
  f.paint(drawn([[-0.12, 1.5], [-0.02, 1.38], [0.1, 1.46]], 0.013, 0.12, -1), PAL.shadowMagic, 1.0);
  // the kite shield on the left forearm: blackened face, a rusted ring for the sun, a violet split
  const SH: [number, number, number] = [-0.12, -0.45, 0.06];
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [SH[0] + dx, SH[1] + dy, SH[2] + dz];
  const toFace: [number, number, number] = [0, Math.PI / 2, 0];
  f.part('armL', extrude(KITE, 0.05), FALLEN_LOOK.dark, { pos: SH, rot: toFace });
  f.part('armL', extrude(KITE.map(([u, v]) => [u * 0.84, v * 0.86 - 0.01]), 0.06), SHIELD_FACE, { pos: at(-0.015, 0, 0), rot: toFace });
  f.part('armL', torus(0.1, 0.016, 3, 10), PAL.rust, { pos: at(-0.05, 0.07, 0), rot: toFace });
  f.part('armL', sphere(0.045, 5, 3), PAL.rust, { pos: at(-0.055, 0.07, 0) });
  f.part('armL', box(0.02, 0.34, 0.024), PAL.shadowMagic, { pos: at(-0.05, -0.14, 0.03), rot: [0.18, 0, 0], glow: 1.1 });
  // the sword in the right hand
  const hand: [number, number, number] = [0, -0.66, 0.03];
  f.part('armR', sword(cyl(0.022, 0.022, 0.2, 6).rotateX(Math.PI / 2), 0), FALLEN_LOOK.strap, { pos: hand });
  f.part('armR', sword(sphere(0.035, 5, 3), -0.11), PAL.rust, { pos: hand });
  f.part('armR', sword(box(0.26, 0.035, 0.045), 0.115), FALLEN_LOOK.dark, { pos: hand });
  f.part('armR', sword(box(0.07, 0.016, 0.74), 0.5), BLADE, { pos: hand });
  f.part('armR', sword(spikeGeo(0.036, 0.14, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), 0.94), BLADE, { pos: hand });
  f.part('armR', sword(box(0.018, 0.022, 0.6), 0.47), PAL.shadowMagic, { pos: hand, glow: 0.9 });
}

export const GEFALLENER: FigureSpec = {
  skeleton: knightSkeleton,
  sculpt: gefallener,
  mesh: { ...HERO.mesh, tol: 0.011 },
  material: { metalness: 0.3, roughness: 0.65 },
  // not mirrored like the hero: the fallen one is his mirror image and holds the sword in the other hand
  height: 1.95,
};

// ------------------------------------------------------------------------------------------------ Leerenwandler

const ROBE = 0x1f1629;
const ROBE_LIGHT = 0x30223f;
const MASK = PAL.obsidianSheen;
const STARE = 0xb894f0;

function wandlerSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 1.0, 0]);
  f.joint('armL', 'body', [-0.24, 0.48, 0.04]);
  f.joint('armR', 'body', [0.24, 0.48, 0.04]);
  return f;
}

/**
 * Leerenwandler: a tall, gaunt shape in a robe of darkness that steps from one shadow into the next. It never touches
 * the ground: the hem frays into tendrils above the floor. Under the pointed hood sits a mask of obsidian with one
 * pale vertical slit; a rift of violet runs down its chest; the long arms end in blades of black glass. A few shards
 * of obsidian drift around it.
 */
function wandler(f: SculptFigure): void {
  const B = { bone: 'body' };
  // the robe: a tall, leaning, faceted cone with a ragged hem
  const robe = prism([0, 1.52, 0.05], [0, 0.42, -0.08], 0.16, 0.3, 7, 0.2);
  const hem: Field = (x, y, z) => Math.max(robe(x, y, z), 0.42 + 0.16 * zig((Math.atan2(z, x) / Math.PI) * 3.5) - y);
  hem.bound = robe.bound;
  f.add(hem, { ...B, color: ROBE, blend: 0 });
  // tendrils hanging from the hem, never quite reaching the floor
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const r = 0.2 + 0.04 * hash3(i, 1, 7);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 0.06;
    f.add(prism([x, 0.62, z], [x * 1.5, 0.12 + 0.1 * hash3(i, 2, 7), z * 1.5 - 0.08], 0.06, 0.006, 5), { ...B, color: i % 2 ? ROBE_LIGHT : ROBE, blend: 0.04 });
  }
  // ragged mantle trailing from the shoulders
  for (const s of [1, -1]) {
    f.add(prism([0.14 * s, 1.56, -0.1], [0.36 * s, 0.98, -0.36], 0.07, 0.006, 5), { ...B, color: ROBE_LIGHT, blend: 0.05 });
    f.add(prism([0.06 * s, 1.5, -0.14], [0.16 * s, 0.82, -0.42], 0.06, 0.006, 5), { ...B, color: ROBE, blend: 0.05 });
  }
  // the rift down the chest
  f.cut(ellipsoid([0, 1.2, 0.25], [0.03, 0.22, 0.06]), { bone: 'body', blend: 0.01 });
  f.paint(ellipsoid([0, 1.2, 0.22], [0.05, 0.25, 0.08]), PAL.shadowMagic, 1.6);
  // pointed hood with the obsidian mask and its slit
  f.add(ellipsoid([0, 1.72, 0.05], [0.16, 0.19, 0.17], [-0.15, 0, 0]), { ...B, color: ROBE, blend: 0.05 });
  f.add(prism([0, 1.78, 0.0], [0, 2.06, -0.18], 0.12, 0.006, 6), { ...B, color: ROBE, blend: 0.04 });
  f.cut(ellipsoid([0, 1.68, 0.22], [0.105, 0.14, 0.1]), { bone: 'body', blend: 0.02 });
  f.add(ellipsoid([0, 1.68, 0.1], [0.075, 0.11, 0.06]), { ...B, color: MASK, blend: 0 });
  f.paint(slab([0, 1.69, 0.16], [0.012, 0.07, 0.04], 0.004), STARE, 1.3);
  // long arms in torn sleeves; blades of black glass for fingers
  for (const s of [1, -1]) {
    const arm = s > 0 ? 'armR' : 'armL';
    const A = { bone: arm };
    const x = 0.24 * s;
    f.add(prism([x, 1.5, 0.04], [x + 0.08 * s, 1.08, 0.12], 0.075, 0.11, 6), { ...A, color: ROBE_LIGHT, blend: 0.02 });
    f.add(prism([x + 0.07 * s, 1.1, 0.12], [x + 0.07 * s, 0.76, 0.22], 0.04, 0.032, 5), { ...A, color: ROBE, blend: 0.02 });
    f.add(slab([x + 0.07 * s, 0.72, 0.23], [0.04, 0.045, 0.03], 0.012), { ...A, color: MASK, blend: 0.015 });
    for (const dx of [-0.035, 0, 0.035])
      f.spike(arm, [x + 0.07 * s + dx * 0.6, 0.69, 0.24], [x + 0.07 * s + dx * 1.4, 0.36, 0.34 - Math.abs(dx)], 0.016, MASK, { sides: 4 });
  }
  // shards of obsidian drifting about it, faintly lit from within
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    f.part('body', octa(0.045 + 0.015 * (i % 2)), MASK, { pos: [Math.cos(a) * 0.42, -0.35 + i * 0.22, Math.sin(a) * 0.36], rot: [a, a * 0.5, 0.3], glow: 0.35 });
  }
}

export const LEERENWANDLER: FigureSpec = {
  skeleton: wandlerSkeleton,
  sculpt: wandler,
  mesh: { cell: 0.02, min: [-0.6, 0.05, -0.62], max: [0.6, 2.1, 0.45], tol: 0.01 },
  material: { roughness: 0.75, metalness: 0.1 },
  height: 2.0,
};

// ------------------------------------------------------------------------------------------------ Sonnenrest

const PHI = (1 + Math.sqrt(5)) / 2;
/** the corners of an icosahedron: where the crust plates sit */
const ICO: Vec[] = [
  [0, 1, PHI], [0, 1, -PHI], [0, -1, PHI], [0, -1, -PHI],
  [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0],
  [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1],
];
const Z = new THREE.Vector3(0, 0, 1);

/** A flat plate (or ray) built along +z, turned to face out along `d` at `r` from the centre. */
function outward(g: THREE.BufferGeometry, d: Vec, r: number, spin: number): THREE.BufferGeometry {
  const n = new THREE.Vector3(...d).normalize();
  g.rotateZ(spin);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, n));
  g.translate(n.x * r, n.y * r, n.z * r);
  return g;
}

function pentagon(r: number): [number, number][] {
  return [0, 1, 2, 3, 4].map((k) => [Math.cos((k / 5) * Math.PI * 2) * r, Math.sin((k / 5) * Math.PI * 2) * r]);
}

function sonnenrestSkeleton(): SculptFigure {
  const f = new SculptFigure();
  f.joint('body', 'root', [0, 0.66, 0]);
  f.joint('shell', 'body', [0, 0, 0]);
  return f;
}

/**
 * Sonnenrest: a scrap of the dead sun, still burning inside. A ball of glut floats knee high in a crust of cooled slag
 * plates that do not close: the fire shows in every gap and pushes out in short rays, one plate is missing. It drips
 * glut. When it swells, the crust lifts off the fire (see the animation) and it bursts.
 */
function sonnenrest(f: SculptFigure): void {
  const B = { bone: 'body' };
  f.add(ball([0, 0.66, 0], 0.25), { ...B, color: PAL.emberDeep, glow: 0.8, blend: 0 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    f.add(ball([Math.cos(a) * 0.12, 0.7 + (i - 1) * 0.08, Math.sin(a) * 0.12], 0.17), { ...B, color: PAL.ember, glow: 0.7, blend: 0.08 });
  }
  f.add(cone([0, 0.46, 0], [0, 0.24, 0.02], 0.07, 0.012), { ...B, color: PAL.magma, glow: 0.7, blend: 0.05 });
  // the crust: pentagonal plates on the icosahedron's corners, one gone
  for (let i = 0; i < ICO.length; i++) {
    if (i === 2) continue;
    const r = 0.3 + 0.025 * hash3(i, 3, 1);
    const plate = extrude(pentagon(0.165 + 0.02 * hash3(i, 5, 1)), 0.05);
    f.part('shell', outward(plate, ICO[i], r, hash3(i, 9, 2) * 1.2), i % 3 ? PAL.slag : PAL.slagLight);
  }
  // rays of fire pushing out through the gaps (the corners of a cube sit between the plates)
  for (const [x, y, z] of [[1, 1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, 1], [1, 1, -1], [-1, 1, 1]] as Vec[]) {
    const ray = spikeGeo(0.035, 0.24, 4).rotateX(Math.PI / 2);
    f.part('shell', outward(ray, [x, y, z], 0.36, 0), PAL.ember, { glow: 0.8 });
  }
  // slag splinters orbiting it
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + 0.5;
    f.part('shell', octa(0.05), PAL.slagLight, { pos: [Math.cos(a) * 0.5, 0.1 - i * 0.12, Math.sin(a) * 0.5], rot: [a, 0.4, a] });
  }
}

export const SONNENREST: FigureSpec = {
  skeleton: sonnenrestSkeleton,
  sculpt: sonnenrest,
  mesh: { cell: 0.022, min: [-0.45, 0.15, -0.45], max: [0.45, 1.05, 0.45], tol: 0.008 },
  material: { roughness: 0.8, metalness: 0.05 },
  height: 1.2,
};
