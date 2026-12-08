import * as THREE from 'three';

/**
 * Signed distance shapes for sculpted figures (`art/sculpt.ts`): negative inside, positive outside, in metres.
 * Points are plain numbers so a field can be sampled tens of thousands of times without allocations.
 */
export type Vec = [number, number, number];
export interface Field {
  (x: number, y: number, z: number): number;
  /** a sphere [x, y, z, r] the solid lies in: lets a sum of many shapes skip the far ones */
  bound?: [number, number, number, number];
}

/** Vector lengths without `Math.hypot`, which is slow in the hot loops of meshing. */
export const len2 = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

function bounded(f: Field, c: Vec, r: number): Field {
  f.bound = [c[0], c[1], c[2], r];
  return f;
}

const mid = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const half = (a: Vec, b: Vec) => len3(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2;

const tmpM = new THREE.Matrix4();
const tmpE = new THREE.Euler();

/** The transposed rotation of a three.js XYZ Euler: turns a world offset into the shape's own frame. */
function frame(rot?: Vec): Float64Array | null {
  if (!rot || (rot[0] === 0 && rot[1] === 0 && rot[2] === 0)) return null;
  const e = tmpM.makeRotationFromEuler(tmpE.set(rot[0], rot[1], rot[2])).elements;
  return Float64Array.of(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]);
}

/** Wraps a shape defined around the origin: moves it to `c` and turns it by `rot`. */
function placed(c: Vec, rot: Vec | undefined, f: Field): Field {
  const m = frame(rot);
  const [cx, cy, cz] = c;
  if (!m) return (x, y, z) => f(x - cx, y - cy, z - cz);
  return (x, y, z) => {
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    return f(m[0] * dx + m[1] * dy + m[2] * dz, m[3] * dx + m[4] * dy + m[5] * dz, m[6] * dx + m[7] * dy + m[8] * dz);
  };
}

export function ball(c: Vec, r: number): Field {
  const [cx, cy, cz] = c;
  return bounded((x, y, z) => len3(x - cx, y - cy, z - cz) - r, c, r);
}

/** Ellipsoid with radii `r` (an approximation that is exact enough for meshing). */
export function ellipsoid(c: Vec, r: Vec, rot?: Vec): Field {
  const [rx, ry, rz] = r;
  const f = placed(c, rot, (x, y, z) => {
    const k0 = len3(x / rx, y / ry, z / rz);
    const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
  });
  return bounded(f, c, Math.max(rx, ry, rz));
}

/** A rounded cone from `a` (radius ra) to `b` (radius rb); equal radii make a capsule. */
export function cone(a: Vec, b: Vec, ra: number, rb: number): Field {
  const [ax, ay, az] = a;
  const bax = b[0] - ax;
  const bay = b[1] - ay;
  const baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const f: Field = (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const yy = px * bax + py * bay + pz * baz;
    const zz = yy - l2;
    const qx = px * l2 - bax * yy;
    const qy = py * l2 - bay * yy;
    const qz = pz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  };
  return bounded(f, mid(a, b), half(a, b) + Math.max(ra, rb));
}

/** A box with half sizes `size`, its edges rounded by `round`. */
export function slab(c: Vec, size: Vec, round: number, rot?: Vec): Field {
  const hx = size[0] - round;
  const hy = size[1] - round;
  const hz = size[2] - round;
  const f = placed(c, rot, (x, y, z) => {
    const qx = Math.abs(x) - hx;
    const qy = Math.abs(y) - hy;
    const qz = Math.abs(z) - hz;
    const out = len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
    return out + Math.min(Math.max(qx, qy, qz), 0) - round;
  });
  return bounded(f, c, len3(size[0], size[1], size[2]));
}

/** A torus lying in its local x/z plane: ring radius `R`, tube radius `r`. */
export function ring(c: Vec, R: number, r: number, rot?: Vec): Field {
  return bounded(placed(c, rot, (x, y, z) => len2(len2(x, z) - R, y) - r), c, R + r);
}

/**
 * A faceted, tapering prism from `a` (apothem ra) to `b` (apothem rb) with `sides` flat faces and flat ends;
 * rb near 0 makes a pyramid. `spin` turns the facets about the axis. The low-poly limb, spike and fold shape.
 */
export function prism(a: Vec, b: Vec, ra: number, rb: number, sides: number, spin = 0): Field {
  const [ax, ay, az] = a;
  const w = new THREE.Vector3(b[0] - ax, b[1] - ay, b[2] - az);
  const L = w.length();
  w.divideScalar(L);
  const u = new THREE.Vector3().crossVectors(w, Math.abs(w.y) < 0.9 ? UP : RIGHT).normalize();
  const v = new THREE.Vector3().crossVectors(w, u);
  const sector = (Math.PI * 2) / sides;
  const slope = L / len2(L, ra - rb);
  const f: Field = (x, y, z) => {
    const dx = x - ax;
    const dy = y - ay;
    const dz = z - az;
    const t = dx * w.x + dy * w.y + dz * w.z;
    const qx = dx * u.x + dy * u.y + dz * u.z;
    const qy = dx * v.x + dy * v.y + dz * v.z;
    const r = ra + (rb - ra) * Math.min(1, Math.max(0, t / L));
    let phi = Math.atan2(qy, qx) + spin;
    phi = ((phi % sector) + sector) % sector - sector / 2;
    const side = (len2(qx, qy) * Math.cos(phi) - r) * slope;
    const cap = Math.max(-t, t - L);
    return side > 0 && cap > 0 ? len2(side, cap) : Math.max(side, cap);
  };
  return bounded(f, mid(a, b), L / 2 + Math.max(ra, rb) / Math.cos(Math.PI / sides));
}

/** A convex body cut from planes [nx, ny, nz, offset] around `c` (normals need not be unit length). */
export function hull(c: Vec, planes: [number, number, number, number][], rot?: Vec): Field {
  const ps = planes.map(([nx, ny, nz, o]) => {
    const l = len3(nx, ny, nz);
    return [nx / l, ny / l, nz / l, o];
  });
  const f = placed(c, rot, (x, y, z) => {
    let d = -1e9;
    for (const p of ps) d = Math.max(d, p[0] * x + p[1] * y + p[2] * z - p[3]);
    return d;
  });
  // the bound reaches the farthest corner: every point where three planes meet inside all the others
  let r = 0;
  const m = new THREE.Matrix3();
  const v = new THREE.Vector3();
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++)
      for (let k = j + 1; k < ps.length; k++) {
        const [a, b, e] = [ps[i], ps[j], ps[k]];
        m.set(a[0], a[1], a[2], b[0], b[1], b[2], e[0], e[1], e[2]);
        if (Math.abs(m.determinant()) < 1e-6) continue;
        v.set(a[3], b[3], e[3]).applyMatrix3(m.invert());
        if (ps.every((p) => p[0] * v.x + p[1] * v.y + p[2] * v.z - p[3] < 1e-6)) r = Math.max(r, v.length());
      }
  return bounded(f, c, r);
}

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);

/** Smooth minimum (union) with blend radius k. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Smooth maximum (intersection; with a negated second field: subtraction). */
export function smax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Hard union of several fields (for carrying points onto a surface, not for meshing: it has no bound). */
export function union(...fs: Field[]): Field {
  return (x, y, z) => {
    let d = 1e9;
    for (const f of fs) d = Math.min(d, f(x, y, z));
    return d;
  };
}

/** Union of several fields with one blend radius. */
export function blend(k: number, ...fs: Field[]): Field {
  return (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k);
    return d;
  };
}

/** A small deterministic hash in 0..1 (paint jitter, ragged hems). */
export function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
