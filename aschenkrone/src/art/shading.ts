import * as THREE from 'three';
import { hash3, len3, type Field } from './sdf';

/** A colour, or a colour that depends on where the face lies. */
export type Paint = number | ((x: number, y: number, z: number) => number);

/** A shape (or a cut) of one joint's part as the shading sees it, in the order the part was built. */
export interface ShadeShape {
  f: Field;
  /** blend reach (m) */
  k: number;
  cut: boolean;
  color?: Paint;
  glow?: number;
  metal?: boolean;
}

/** A recolouring volume: faces whose centre lies inside take its colour. */
export interface ShadePaint {
  f: Field;
  color: Paint;
  glow: number;
}

const AO: [number, number][] = [
  [0.05, 0.35],
  [0.1, 0.3],
  [0.2, 0.25],
];
/** Faces whose normals stay within ~15° of a plate's first face join that plate. */
const PLATE_COS = 0.966;
const WHITE = new THREE.Color(0xffffff);
const col = new THREE.Color();

/**
 * Per-face colour, normal and glow of one meshed part. Faces of the same shape that point the same way form a plate,
 * and a plate is shaded as one: one normal, one brightness (occlusion from the whole figure `F`, darker towards the
 * ground, a small random tint per plate, worn convex edges on metal). That keeps flat armour flat instead of crumpled.
 */
export function shadeFaces(
  vp: number[],
  tris: number[],
  shapes: ShadeShape[],
  paints: ShadePaint[],
  F: Field,
  h: number,
  top: number,
): { pos: Float32Array; nor: Float32Array; col: Float32Array; glow: Float32Array } {
  const nt = tris.length / 3;
  const n = new Float32Array(nt * 3);
  const c = new Float32Array(nt * 3);
  const area = new Float32Array(nt);
  const base = new Float32Array(nt * 3);
  const owner = new Int32Array(nt);
  const paintOf = new Int32Array(nt);
  const glowOf = new Float32Array(nt);
  const light = new Float32Array(nt);
  const wear = new Float32Array(nt);
  const e = h * 0.6;
  const first = Math.max(0, shapes.findIndex((s) => !s.cut));
  for (let t = 0; t < nt; t++) {
    const a = tris[t * 3] * 3;
    const b = tris[t * 3 + 1] * 3;
    const d = tris[t * 3 + 2] * 3;
    const ux = vp[b] - vp[a];
    const uy = vp[b + 1] - vp[a + 1];
    const uz = vp[b + 2] - vp[a + 2];
    const wx = vp[d] - vp[a];
    const wy = vp[d + 1] - vp[a + 1];
    const wz = vp[d + 2] - vp[a + 2];
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const nl = len3(nx, ny, nz) || 1;
    n[t * 3] = nx / nl;
    n[t * 3 + 1] = ny / nl;
    n[t * 3 + 2] = nz / nl;
    area[t] = nl / 2;
    const cx = vp[a] + (ux + wx) / 3;
    const cy = vp[a + 1] + (uy + wy) / 3;
    const cz = vp[a + 2] + (uz + wz) / 3;
    c[t * 3] = cx;
    c[t * 3 + 1] = cy;
    c[t * 3 + 2] = cz;
    // the face belongs to the shape that formed the surface there: replay the part, the nearest shape wins and a cut
    // keeps the shape it carved (a face set into a carved hood is the face's, not the hood's)
    let best = 1e9;
    let o = first;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      const bs = s.f.bound;
      if (bs) {
        const lb = len3(cx - bs[0], cy - bs[1], cz - bs[2]) - bs[3];
        if (s.cut ? lb + best >= s.k : lb >= best + s.k) continue;
      }
      const v = s.f(cx, cy, cz);
      if (s.cut) best = Math.max(best, -v);
      else if (v < best) {
        best = v;
        o = i;
      }
    }
    owner[t] = o;
    let paint: Paint = shapes[o].color ?? 0;
    let g = shapes[o].glow ?? 0;
    paintOf[t] = -1;
    for (let i = 0; i < paints.length; i++)
      if (paints[i].f(cx, cy, cz) < 0) {
        paint = paints[i].color;
        g = paints[i].glow;
        paintOf[t] = i;
      }
    glowOf[t] = g;
    col.setHex(typeof paint === 'number' ? paint : paint(cx, cy, cz));
    base[t * 3] = col.r;
    base[t * 3 + 1] = col.g;
    base[t * 3 + 2] = col.b;
    // occlusion: how much of the figure closes in along the (smooth) field normal
    const f0 = F(cx, cy, cz);
    let gx = F(cx + e, cy, cz) - f0;
    let gy = F(cx, cy + e, cz) - f0;
    let gz = F(cx, cy, cz + e) - f0;
    const gl = len3(gx, gy, gz) || 1;
    gx /= gl;
    gy /= gl;
    gz /= gl;
    let occ = 0;
    for (const [s, wt] of AO) occ += (Math.max(0, s - F(cx + gx * s, cy + gy * s, cz + gz * s)) / s) * wt;
    light[t] = Math.max(0.38, 1 - occ * 1.3) * (0.68 + 0.32 * Math.min(1, Math.max(0, cy / (top * 0.55))));
    if (shapes[o].metal && g === 0) {
      // worn plate: convex edges (positive curvature of the field) catch the light
      const lap = (F(cx + e, cy, cz) + F(cx - e, cy, cz) + F(cx, cy + e, cz) + F(cx, cy - e, cz) + F(cx, cy, cz + e) + F(cx, cy, cz - e) - 6 * f0) / (e * e);
      wear[t] = Math.min(0.45, Math.max(0, lap * 0.016 - 0.15));
    }
  }

  // neighbours across shared edges
  const edge = new Map<number, number>();
  const nb = new Int32Array(nt * 3).fill(-1);
  const nv = vp.length / 3;
  for (let t = 0; t < nt; t++)
    for (let k = 0; k < 3; k++) {
      const a = tris[t * 3 + k];
      const b = tris[t * 3 + ((k + 1) % 3)];
      const key = Math.min(a, b) * nv + Math.max(a, b);
      const other = edge.get(key);
      if (other === undefined) edge.set(key, t * 3 + k);
      else {
        nb[t * 3 + k] = Math.floor(other / 3);
        nb[other] = t;
      }
    }
  // plates: grown from the largest faces over neighbours of the same shape, paint and glow facing the same way
  const plate = new Int32Array(nt).fill(-1);
  const order = Array.from({ length: nt }, (_, i) => i).sort((p, q) => area[q] - area[p]);
  const plates: { n: [number, number, number]; light: number; wear: number; tint: number }[] = [];
  const queue: number[] = [];
  for (const seed of order) {
    if (plate[seed] >= 0) continue;
    const id = plates.length;
    const sx = n[seed * 3];
    const sy = n[seed * 3 + 1];
    const sz = n[seed * 3 + 2];
    let ax = 0;
    let ay = 0;
    let az = 0;
    let al = 0;
    let aw = 0;
    let sum = 0;
    plate[seed] = id;
    queue.length = 0;
    queue.push(seed);
    while (queue.length) {
      const t = queue.pop()!;
      const w = area[t];
      ax += n[t * 3] * w;
      ay += n[t * 3 + 1] * w;
      az += n[t * 3 + 2] * w;
      al += light[t] * w;
      aw += wear[t] * w;
      sum += w;
      for (let k = 0; k < 3; k++) {
        const q = nb[t * 3 + k];
        if (q < 0 || plate[q] >= 0 || owner[q] !== owner[seed] || paintOf[q] !== paintOf[seed] || glowOf[q] !== glowOf[seed]) continue;
        if (n[q * 3] * sx + n[q * 3 + 1] * sy + n[q * 3 + 2] * sz < PLATE_COS) continue;
        plate[q] = id;
        queue.push(q);
      }
    }
    const l = len3(ax, ay, az) || 1;
    sum = sum || 1;
    plates.push({ n: [ax / l, ay / l, az / l], light: al / sum, wear: aw / sum, tint: 0.96 + 0.08 * hash3(c[seed * 3] * 13, c[seed * 3 + 1] * 13, c[seed * 3 + 2] * 13) });
  }

  // splinters along creases and blends would flicker on their own: a small plate takes the shading of the
  // neighbouring plate that faces most nearly the same way
  const plateArea = new Float32Array(plates.length);
  for (let t = 0; t < nt; t++) plateArea[plate[t]] += area[t];
  const members: number[][] = plates.map(() => []);
  for (let t = 0; t < nt; t++) members[plate[t]].push(t);
  const small = (h * 2) ** 2;
  const target = Int32Array.from(plates, (_, i) => i);
  const root = (i: number): number => (target[i] === i ? i : (target[i] = root(target[i])));
  for (const i of Array.from(plates.keys()).sort((p, q) => plateArea[p] - plateArea[q])) {
    if (plateArea[i] >= small) break;
    let best = -1;
    let bestDot = 0.5;
    for (const t of members[i])
      for (let k = 0; k < 3; k++) {
        const q = nb[t * 3 + k];
        if (q < 0) continue;
        const j = root(plate[q]);
        if (j === i) continue;
        const d = plates[i].n[0] * plates[j].n[0] + plates[i].n[1] * plates[j].n[1] + plates[i].n[2] * plates[j].n[2];
        if (d > bestDot && glowOf[q] === glowOf[t]) {
          bestDot = d;
          best = j;
        }
      }
    if (best >= 0) {
      target[i] = best;
      plateArea[best] += plateArea[i];
    }
  }
  for (let t = 0; t < nt; t++) plate[t] = root(plate[t]);

  const pos = new Float32Array(nt * 9);
  const nor = new Float32Array(nt * 9);
  const colr = new Float32Array(nt * 9);
  const glow = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const p = plates[plate[t]];
    col.setRGB(base[t * 3], base[t * 3 + 1], base[t * 3 + 2]).lerp(WHITE, p.wear * 0.14);
    let k = Math.min(1, p.light + p.wear * 0.12) * p.tint;
    if (glowOf[t] > 0) k = Math.max(k, 0.85);
    for (let v = 0; v < 3; v++) {
      const vi = tris[t * 3 + v] * 3;
      const ov = t * 9 + v * 3;
      pos[ov] = vp[vi];
      pos[ov + 1] = vp[vi + 1];
      pos[ov + 2] = vp[vi + 2];
      nor[ov] = p.n[0];
      nor[ov + 1] = p.n[1];
      nor[ov + 2] = p.n[2];
      colr[ov] = col.r * k;
      colr[ov + 1] = col.g * k;
      colr[ov + 2] = col.b * k;
      glow[t * 3 + v] = glowOf[t];
    }
  }
  return { pos, nor, col: colr, glow };
}
