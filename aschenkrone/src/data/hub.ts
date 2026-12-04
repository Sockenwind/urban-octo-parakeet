import { seededRandom } from '../core/rng';

/**
 * The settlement "Letzte Flamme" as plain data (village-local metres, x right, z towards the viewer).
 * The intro set and the walkable hub are both built from this plan, so they always match.
 */

export type NpcId = 'hedda' | 'brann' | 'oswin' | 'chronistin';
export const NPC_IDS: NpcId[] = ['hedda', 'brann', 'oswin', 'chronistin'];

export interface HousePlan {
  x: number;
  z: number;
  rot: number;
  v: number;
  /** footprint (without roof overhang) */
  w: number;
  d: number;
  /** scale (huts of the settlement are smaller) */
  s: number;
}

export interface Placed {
  x: number;
  z: number;
  rot: number;
  s: number;
}

export interface FolkPlan extends Placed {
  v: number;
  lantern: boolean;
}

export interface VillagePlan {
  fire: { x: number; z: number };
  houses: HousePlan[];
  posts: Placed[];
  folk: FolkPlan[];
  entrance: { x: number; z: number };
  rails: { x: number; z0: number; z1: number };
  lift: Placed;
}

export type HubPropKind = 'stall' | 'anvil' | 'forge' | 'rack' | 'lectern' | 'crates' | 'stones' | 'lamp' | 'woodpile' | 'well' | 'cart';

export interface HubProp extends Placed {
  kind: HubPropKind;
  /** blocked radius in metres */
  r: number;
}

export interface NpcPlan {
  id: NpcId;
  x: number;
  z: number;
  /** facing (rotation about y, 0 = +z) */
  rot: number;
}

export interface HubPlan extends VillagePlan {
  npcs: NpcPlan[];
  props: HubProp[];
}

const FIRE = { x: 0, z: -3 };
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/** The village as seen in the intro (houses around the fire, palisade, villagers, mine entrance, lift). */
export function villagePlan(): VillagePlan {
  const rnd = seededRandom(17);
  const houses: HousePlan[] = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI * 0.82 + (i / (N - 1)) * Math.PI * 1.64 + (rnd() - 0.5) * 0.12;
    const r = 15 + rnd() * 6;
    const x = Math.sin(a) * r;
    const z = 4 + Math.cos(a) * r;
    if (z < -9) continue;
    const v = i % 3;
    houses.push({ x, z, rot: face(x, z, FIRE.x, FIRE.z), v, w: 3.2 + v * 0.4, d: 3, s: 1 });
  }
  const posts: Placed[] = [];
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * 0.62 + (i / 45) * Math.PI * 1.24;
    const r = 27 + Math.sin(i * 1.7) * 0.3;
    posts.push({ x: Math.sin(a) * r, z: 4 + Math.cos(a) * r, rot: rnd() * 3, s: 0.9 + rnd() * 0.25 });
  }
  const folk: FolkPlan[] = [];
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + (i / 9) * Math.PI * 1.6 + (rnd() - 0.5) * 0.3;
    const r = 6.2 + rnd() * 2.5;
    const x = FIRE.x + Math.sin(a) * r;
    const z = FIRE.z + Math.cos(a) * r;
    if (x > -1.5 && z > -1) continue; // keep the hero's spot and the intro camera path free
    folk.push({ x, z, rot: face(x, z, FIRE.x, FIRE.z), s: 0.95 + rnd() * 0.15, v: i, lantern: i % 3 === 0 });
  }
  return {
    fire: { ...FIRE },
    houses,
    posts,
    folk,
    entrance: { x: 0, z: -13.2 },
    rails: { x: 0, z0: -15, z1: -5 },
    lift: { x: 7, z: -10.6, rot: -0.35, s: 1.25 },
  };
}

/** Where the walkable hub sits in its tile map: world = local + offset. */
export const HUB = {
  size: 56,
  offsetX: 28,
  offsetZ: 18,
  /** walkable: inside the palisade (circle around the village centre) … */
  plaza: { x: 0, z: 4, r: 24.4 },
  /** … up to the foot of the cliff; next to the cliff only the middle is open */
  cliffZ: -12,
  sideZ: -6.5,
  sideX: 17,
  fireScale: 2.4,
  fireBlock: 1.7,
  houseMargin: 0.7,
  folkBlock: 0.45,
  liftBlock: 1.1,
  heroStart: { x: 1.5, z: 5.5 },
  liftArrival: { x: 6.9, z: -8.0 },
} as const;

/** The walkable hub: the village plan plus the four figures and their workplaces. */
export function hubPlan(): HubPlan {
  const v = villagePlan();
  const c = (x: number, z: number) => face(x, z, 0, 2);
  const npcs: NpcPlan[] = [
    { id: 'hedda', x: -9.3, z: 1.6, rot: c(-9.3, 1.6) },
    { id: 'brann', x: 9.2, z: 1.8, rot: c(9.2, 1.8) },
    { id: 'oswin', x: 3.6, z: -8.9, rot: c(3.6, -8.9) },
    { id: 'chronistin', x: -5.6, z: -8.2, rot: c(-5.6, -8.2) },
  ];
  const at = (id: NpcId, d: number, side = 0) => {
    const n = npcs.find((m) => m.id === id)!;
    return { x: n.x + Math.sin(n.rot) * d + Math.cos(n.rot) * side, z: n.z + Math.cos(n.rot) * d - Math.sin(n.rot) * side, rot: n.rot };
  };
  const props: HubProp[] = [
    // the stall stands beside Hedda (north of her, away from the camera) so it never hides her
    { kind: 'stall', ...at('hedda', -0.2, 1.9), s: 1, r: 1.2 },
    { kind: 'crates', ...at('hedda', -1.2, -1.3), s: 1, r: 0.6 },
    { kind: 'anvil', ...at('brann', 0.62, 0.36), s: 1, r: 0.5 },
    { kind: 'forge', ...at('brann', -1.2, -1.1), s: 1, r: 1.0 },
    { kind: 'rack', ...at('oswin', -0.2, 1.5), s: 1, r: 0.55 },
    { kind: 'lectern', ...at('chronistin', 0.95), s: 1, r: 0.45 },
    { kind: 'stones', ...at('chronistin', -0.9, 1.6), s: 1, r: 0.7 },
  ];
  props.push({ kind: 'well', x: -4.2, z: 9.2, rot: 0.4, s: 1, r: 1.0 }, { kind: 'cart', x: 6.4, z: 9.6, rot: -0.9, s: 1, r: 1.1 });
  // an inner ring of huts so the square is framed by buildings (the intro houses stand further out)
  const outer = v.houses.slice();
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 0.66 + (i / 10) * Math.PI * 1.32;
    const x = Math.sin(a) * 13.5;
    const z = 4 + Math.cos(a) * 13.5;
    if (outer.some((h) => Math.hypot(h.x - x, h.z - z) < 5)) continue;
    if ([...npcs, ...props].some((b) => Math.hypot(b.x - x, b.z - z) < 4.5)) continue;
    const hv = i % 3;
    v.houses.push({ x, z, rot: face(x, z, 0, 4), v: hv, w: (3.2 + hv * 0.4) * 0.8, d: 3 * 0.8, s: 0.8 });
  }
  // lamp posts around the square, clear of the workplaces, the rails and the hero's start
  const busy = [...npcs, ...props, { x: HUB.heroStart.x, z: HUB.heroStart.z }, { x: v.lift.x, z: v.lift.z }];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const x = Math.sin(a) * 10.5;
    const z = 4 + Math.cos(a) * 10.5;
    if (z < -6 && Math.abs(x) < 3) continue;
    if (busy.some((b) => Math.hypot(b.x - x, b.z - z) < 3)) continue;
    props.push({ kind: 'lamp', x, z, rot: face(x, z, 0, 4), s: 1, r: 0.3 });
  }
  // firewood and barrels next to the house doors
  plan_clutter: for (const [i, h] of outer.entries()) {
    const c = Math.cos(h.rot);
    const s = Math.sin(h.rot);
    const lx = (i % 2 ? 1 : -1) * (h.w / 2 + 0.55);
    const lz = h.d / 2 - 0.6;
    const x = h.x + lx * c + lz * s;
    const z = h.z - lx * s + lz * c;
    for (const n of npcs) if (Math.hypot(n.x - x, n.z - z) < 2.5) continue plan_clutter;
    props.push({ kind: i % 3 === 1 ? 'crates' : 'woodpile', x, z, rot: h.rot, s: 0.9, r: 0.6 });
  }
  // villagers keep clear of the figures, their workplaces and the hero's start
  const keep = [...npcs.map((n) => ({ x: n.x, z: n.z, r: 2.6 })), ...props.map((p) => ({ x: p.x, z: p.z, r: p.r + 1.2 })), { x: HUB.heroStart.x, z: HUB.heroStart.z, r: 2.5 }];
  v.folk = v.folk.filter((f) => keep.every((k) => Math.hypot(f.x - k.x, f.z - k.z) > k.r));
  return { ...v, npcs, props };
}
