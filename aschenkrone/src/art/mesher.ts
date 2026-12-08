import { len3, type Field, type Vec } from './sdf';

/**
 * Meshing for sculpted figures (`art/sculpt.ts`): surface nets with dual-contouring vertices turn a distance field
 * into a closed triangle mesh, quadric edge collapse then merges what is flat into a few large facets.
 */

/** Surface nets with dual-contouring vertices: one vertex per grid cell the surface crosses, quads across sign changes. */
export function surfaceNets(F: Field, min: Vec, max: Vec, h: number): { vp: number[]; tris: number[] } {
  const [x0, y0, z0] = min;
  const nx = Math.ceil((max[0] - x0) / h);
  const ny = Math.ceil((max[1] - y0) / h);
  const nz = Math.ceil((max[2] - z0) / h);
  const sx = nx + 1;
  const sy = ny + 1;
  const val = new Float32Array(sx * sy * (nz + 1));
  const at = (i: number, j: number, k: number) => i + sx * (j + sy * k);
  // narrow band: a coarse grid first; fine samples only where the surface can be near (distances grow at most
  // one metre per metre), elsewhere the coarse value stands in – only its sign matters there
  const S = 4;
  const cx = Math.ceil(nx / S) + 1;
  const cy = Math.ceil(ny / S) + 1;
  const coarse = new Float32Array(cx * cy * (Math.ceil(nz / S) + 1));
  for (let k = 0; k * S <= nz + S - 1; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) coarse[i + cx * (j + cy * k)] = F(x0 + i * S * h, y0 + j * S * h, z0 + k * S * h);
  const band = h * (S * 0.87 + 2);
  for (let k = 0; k <= nz; k++)
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const c = coarse[Math.round(i / S) + cx * (Math.round(j / S) + cy * Math.round(k / S))];
        val[at(i, j, k)] = Math.abs(c) > band ? c : F(x0 + i * h, y0 + j * h, z0 + k * h);
      }

  const cellV = new Int32Array(nx * ny * nz).fill(-1);
  const cellAt = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const vp: number[] = [];
  const corner = new Float32Array(8);
  const e = h * 0.05;
  const ata = new Float64Array(6);
  const atb = new Float64Array(3);
  const sol = [0, 0, 0];
  /** Minimises |A x - b|² + λ|x - m|² (A from the plane normals) by Cramer's rule on the 3×3 normal equations. */
  const solveQef = (mx: number, my: number, mz: number): number[] => {
    const l = 0.02;
    const a00 = ata[0] + l;
    const a01 = ata[1];
    const a02 = ata[2];
    const a11 = ata[3] + l;
    const a12 = ata[4];
    const a22 = ata[5] + l;
    const b0 = atb[0] + l * mx;
    const b1 = atb[1] + l * my;
    const b2 = atb[2] + l * mz;
    const det = a00 * (a11 * a22 - a12 * a12) - a01 * (a01 * a22 - a12 * a02) + a02 * (a01 * a12 - a11 * a02);
    if (Math.abs(det) < 1e-12) {
      sol[0] = mx;
      sol[1] = my;
      sol[2] = mz;
      return sol;
    }
    sol[0] = (b0 * (a11 * a22 - a12 * a12) - a01 * (b1 * a22 - a12 * b2) + a02 * (b1 * a12 - a11 * b2)) / det;
    sol[1] = (a00 * (b1 * a22 - b2 * a12) - b0 * (a01 * a22 - a12 * a02) + a02 * (a01 * b2 - b1 * a02)) / det;
    sol[2] = (a00 * (a11 * b2 - a12 * b1) - a01 * (a01 * b2 - b1 * a02) + b0 * (a01 * a12 - a11 * a02)) / det;
    return sol;
  };
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          corner[c] = val[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))];
          if (corner[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        // dual contouring: the point that best fits the tangent planes at the edge crossings, so the vertex sits on
        // the ridge where two plates meet instead of rounding it off (regularised towards the crossings' mean)
        let n = 0;
        let mx = 0;
        let my = 0;
        let mz = 0;
        ata.fill(0);
        atb.fill(0);
        for (let a = 0; a < 8; a++)
          for (let bit = 1; bit < 8; bit <<= 1) {
            const b = a | bit;
            if (b === a || ((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const t = corner[a] / (corner[a] - corner[b]);
            const px = x0 + (i + (a & 1) + t * ((b & 1) - (a & 1))) * h;
            const py = y0 + (j + ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1))) * h;
            const pz = z0 + (k + ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1))) * h;
            // forward differences: four samples instead of six
            const f0 = F(px, py, pz);
            let gx = F(px + e, py, pz) - f0;
            let gy = F(px, py + e, pz) - f0;
            let gz = F(px, py, pz + e) - f0;
            const gl = len3(gx, gy, gz) || 1;
            gx /= gl;
            gy /= gl;
            gz /= gl;
            const d = gx * px + gy * py + gz * pz;
            ata[0] += gx * gx;
            ata[1] += gx * gy;
            ata[2] += gx * gz;
            ata[3] += gy * gy;
            ata[4] += gy * gz;
            ata[5] += gz * gz;
            atb[0] += gx * d;
            atb[1] += gy * d;
            atb[2] += gz * d;
            mx += px;
            my += py;
            mz += pz;
            n++;
          }
        mx /= n;
        my /= n;
        mz /= n;
        const v = solveQef(mx, my, mz);
        const cl = (q: number, lo: number) => Math.min(lo + h * 1.25, Math.max(lo - h * 0.25, q));
        cellV[cellAt(i, j, k)] = vp.length / 3;
        vp.push(cl(v[0], x0 + i * h), cl(v[1], y0 + j * h), cl(v[2], z0 + k * h));
      }
  // quads across every grid edge with a sign change; the winding follows which end is inside
  const quads: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => (flip ? quads.push(d, c, b, a) : quads.push(a, b, c, d));
  for (let k = 1; k < nz; k++)
    for (let j = 1; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const inside = val[at(i, j, k)] < 0;
        if (inside === val[at(i + 1, j, k)] < 0) continue;
        quad(cellV[cellAt(i, j - 1, k - 1)], cellV[cellAt(i, j, k - 1)], cellV[cellAt(i, j, k)], cellV[cellAt(i, j - 1, k)], !inside);
      }
  for (let k = 1; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 1; i < nx; i++) {
        const inside = val[at(i, j, k)] < 0;
        if (inside === val[at(i, j + 1, k)] < 0) continue;
        quad(cellV[cellAt(i - 1, j, k - 1)], cellV[cellAt(i, j, k - 1)], cellV[cellAt(i, j, k)], cellV[cellAt(i - 1, j, k)], inside);
      }
  for (let k = 0; k < nz; k++)
    for (let j = 1; j < ny; j++)
      for (let i = 1; i < nx; i++) {
        const inside = val[at(i, j, k)] < 0;
        if (inside === val[at(i, j, k + 1)] < 0) continue;
        quad(cellV[cellAt(i - 1, j - 1, k)], cellV[cellAt(i, j - 1, k)], cellV[cellAt(i, j, k)], cellV[cellAt(i - 1, j, k)], !inside);
      }
  const tris: number[] = [];
  const d2 = (a: number, b: number) => (vp[a * 3] - vp[b * 3]) ** 2 + (vp[a * 3 + 1] - vp[b * 3 + 1]) ** 2 + (vp[a * 3 + 2] - vp[b * 3 + 2]) ** 2;
  for (let q = 0; q < quads.length; q += 4) {
    const a = quads[q];
    const b = quads[q + 1];
    const c = quads[q + 2];
    const d = quads[q + 3];
    if (d2(a, c) <= d2(b, d)) tris.push(a, b, c, a, c, d);
    else tris.push(a, b, d, b, c, d);
  }
  return { vp, tris };
}

/** A binary min-heap of (cost, id) pairs. */
class Heap {
  private readonly cost: number[] = [];
  private readonly id: number[] = [];
  get size(): number {
    return this.cost.length;
  }
  get top(): number {
    return this.cost[0];
  }
  push(c: number, id: number): void {
    let i = this.cost.length;
    this.cost.push(c);
    this.id.push(id);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.cost[p] <= c) break;
      this.cost[i] = this.cost[p];
      this.id[i] = this.id[p];
      i = p;
    }
    this.cost[i] = c;
    this.id[i] = id;
  }
  pop(): number {
    const out = this.id[0];
    const c = this.cost.pop()!;
    const id = this.id.pop()!;
    const n = this.cost.length;
    if (n === 0) return out;
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= n) break;
      if (m + 1 < n && this.cost[m + 1] < this.cost[m]) m++;
      if (this.cost[m] >= c) break;
      this.cost[i] = this.cost[m];
      this.id[i] = this.id[m];
      i = m;
    }
    this.cost[i] = c;
    this.id[i] = id;
    return out;
  }
}

/**
 * Quadric edge collapse (Garland–Heckbert) on a closed mesh: merges the cheapest edges while the summed squared
 * distance to the original face planes stays below `tol`², so flat plates end as a few large facets and creases stay.
 * Collapses that would open, pinch or fold the surface or leave a needle are skipped: the mesh stays closed.
 */
export function decimate(vp: number[], tris: number[], tol: number, pinned?: Uint8Array): { vp: number[]; tris: number[] } {
  const nv = vp.length / 3;
  const nt = tris.length / 3;
  const P = Float64Array.from(vp);
  const T = Int32Array.from(tris);
  const Q = new Float64Array(nv * 10);
  const faceAlive = new Uint8Array(nt).fill(1);
  const dead = new Uint8Array(nv);
  const version = new Uint32Array(nv);
  const vf: number[][] = Array.from({ length: nv }, () => []);
  const nrm = [0, 0, 0];
  /** Twice the area of the triangle (first corner at `pa[oa..]`, then vertices b, c); leaves the unit normal in `nrm`. */
  const normal = (pa: ArrayLike<number>, oa: number, b: number, c: number): number => {
    const ux = P[b * 3] - pa[oa];
    const uy = P[b * 3 + 1] - pa[oa + 1];
    const uz = P[b * 3 + 2] - pa[oa + 2];
    const wx = P[c * 3] - pa[oa];
    const wy = P[c * 3 + 1] - pa[oa + 1];
    const wz = P[c * 3 + 2] - pa[oa + 2];
    nrm[0] = uy * wz - uz * wy;
    nrm[1] = uz * wx - ux * wz;
    nrm[2] = ux * wy - uy * wx;
    const l = len3(nrm[0], nrm[1], nrm[2]);
    if (l > 0) for (let i = 0; i < 3; i++) nrm[i] /= l;
    return l;
  };
  /** Triangle shape 0..1 (1 = equilateral), same corners as `normal`. */
  const quality = (pa: ArrayLike<number>, oa: number, b: number, c: number): number => {
    const twice = normal(pa, oa, b, c);
    let l = 0;
    for (let i = 0; i < 3; i++) l += (P[b * 3 + i] - pa[oa + i]) ** 2 + (P[c * 3 + i] - pa[oa + i]) ** 2 + (P[b * 3 + i] - P[c * 3 + i]) ** 2;
    return l > 0 ? (3.464 * twice) / l : 0;
  };
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3];
    if (normal(P, a * 3, T[t * 3 + 1], T[t * 3 + 2]) > 0) {
      const [x, y, z] = nrm;
      const d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
      const q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
      for (let v = 0; v < 3; v++) for (let i = 0; i < 10; i++) Q[T[t * 3 + v] * 10 + i] += q[i];
    }
    for (let v = 0; v < 3; v++) vf[T[t * 3 + v]].push(t);
  }
  const q = new Float64Array(10);
  const err = (x: number, y: number, z: number) =>
    q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  // where the merged vertex may go: both ends, the middle and the quadric's minimum if it lies near the edge
  const cand: number[] = [];
  const order: number[] = [];
  const candidates = (a: number, b: number): number => {
    for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i];
    const [ax, ay, az, bx, by, bz] = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2]];
    cand.length = 0;
    cand.push(ax, ay, az, bx, by, bz, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    const det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]);
    if (Math.abs(det) > 1e-10) {
      const [b0, b1, b2] = [-q[3], -q[6], -q[8]];
      const x = (b0 * (q[4] * q[7] - q[5] * q[5]) - q[1] * (b1 * q[7] - q[5] * b2) + q[2] * (b1 * q[5] - q[4] * b2)) / det;
      const y = (q[0] * (b1 * q[7] - b2 * q[5]) - b0 * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * b2 - b1 * q[2])) / det;
      const z = (q[0] * (q[4] * b2 - q[5] * b1) - q[1] * (q[1] * b2 - b1 * q[2]) + b0 * (q[1] * q[5] - q[4] * q[2])) / det;
      if (len3(x - cand[6], y - cand[7], z - cand[8]) < len3(bx - ax, by - ay, bz - az)) cand.push(x, y, z);
    }
    order.length = 0;
    for (let i = 0; i < cand.length; i += 3) order.push(Math.max(0, err(cand[i], cand[i + 1], cand[i + 2])), i);
    let best = Infinity;
    for (let i = 0; i < order.length; i += 2) best = Math.min(best, order[i]);
    return best;
  };
  const old = [0, 0, 0];
  /** Moving both ends to `cand[i..]` must not fold a face over or squash it into a needle. */
  const fits = (a: number, b: number, i: number, shared: number[]): boolean => {
    for (const v of [a, b])
      for (const t of vf[v]) {
        if (shared.includes(t)) continue;
        const k = T[t * 3] === v ? 0 : T[t * 3 + 1] === v ? 1 : 2;
        const o1 = T[t * 3 + ((k + 1) % 3)];
        const o2 = T[t * 3 + ((k + 2) % 3)];
        const was = quality(P, v * 3, o1, o2);
        [old[0], old[1], old[2]] = nrm;
        const now = quality(cand, i, o1, o2);
        if ((was > 0.01 && old[0] * nrm[0] + old[1] * nrm[1] + old[2] * nrm[2] < 0.5) || now < 0.01 || (now < 0.06 && now < was)) return false;
      }
    return true;
  };
  // edges live in the heap as (a, b, version a, version b); stale entries are skipped when popped
  const ea: number[] = [];
  const eb: number[] = [];
  const eva: number[] = [];
  const evb: number[] = [];
  const heap = new Heap();
  const limit = tol * tol;
  // a pinned vertex (on the edge of a painted area) stays where it is: an edge to it may only collapse onto it
  const pin = pinned ? Uint8Array.from(pinned) : new Uint8Array(nv);
  const pushEdge = (a: number, b: number) => {
    const c = candidates(a, b);
    if (c > limit || (pin[a] && pin[b])) return;
    heap.push(c, ea.length);
    ea.push(a);
    eb.push(b);
    eva.push(version[a]);
    evb.push(version[b]);
  };
  for (let t = 0; t < nt; t++)
    for (let v = 0; v < 3; v++) {
      const a = T[t * 3 + v];
      const b = T[t * 3 + ((v + 1) % 3)];
      if (a < b) pushEdge(a, b);
    }
  const ring = (v: number, out: Set<number>) => {
    out.clear();
    for (const t of vf[v]) for (let k = 0; k < 3; k++) if (T[t * 3 + k] !== v) out.add(T[t * 3 + k]);
  };
  const refused = new Set<number>();
  const na = new Set<number>();
  const nb = new Set<number>();
  while (heap.size && heap.top <= limit) {
    const id = heap.pop();
    const a = ea[id];
    const b = eb[id];
    if (dead[a] || dead[b] || eva[id] !== version[a] || evb[id] !== version[b]) continue;
    const shared = vf[a].filter((t) => T[t * 3] === b || T[t * 3 + 1] === b || T[t * 3 + 2] === b);
    if (shared.length !== 2) continue;
    // link condition: only the two faces' opposite corners may neighbour both ends, else the surface pinches
    ring(a, na);
    ring(b, nb);
    let common = 0;
    for (const v of na) if (nb.has(v)) common++;
    if (common !== 2 || na.size + nb.size < 8) continue;
    // the cheapest place that keeps every face in shape
    candidates(a, b);
    let pick = -1;
    let pickErr = Infinity;
    const only = pin[a] ? 0 : pin[b] ? 3 : -1;
    for (let j = 0; j < order.length; j += 2)
      if ((only < 0 || order[j + 1] === only) && order[j] <= limit && order[j] < pickErr && fits(a, b, order[j + 1], shared)) [pick, pickErr] = [order[j + 1], order[j]];
    if (pick < 0) {
      refused.add(a * nv + b);
      continue;
    }
    P[a * 3] = cand[pick];
    P[a * 3 + 1] = cand[pick + 1];
    P[a * 3 + 2] = cand[pick + 2];
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    pin[a] |= pin[b];
    for (const t of shared) {
      faceAlive[t] = 0;
      for (let k = 0; k < 3; k++) {
        const u = T[t * 3 + k];
        if (u !== a && u !== b) vf[u] = vf[u].filter((x) => x !== t);
      }
    }
    for (const t of vf[b]) {
      if (!faceAlive[t]) continue;
      for (let k = 0; k < 3; k++) if (T[t * 3 + k] === b) T[t * 3 + k] = a;
      vf[a].push(t);
    }
    vf[a] = vf[a].filter((t) => faceAlive[t]);
    vf[b] = [];
    dead[b] = 1;
    version[a]++;
    // the new vertex's edges get new costs; edges refused nearby may pass now that the shape around them changed
    ring(a, na);
    for (const v of na) {
      pushEdge(Math.min(a, v), Math.max(a, v));
      ring(v, nb);
      for (const w of nb) {
        const key = Math.min(v, w) * nv + Math.max(v, w);
        if (w !== a && refused.delete(key)) pushEdge(Math.min(v, w), Math.max(v, w));
      }
    }
  }
  // compact: keep live faces and the vertices they use
  const remap = new Int32Array(nv).fill(-1);
  const outV: number[] = [];
  const outT: number[] = [];
  for (let t = 0; t < nt; t++) {
    if (!faceAlive[t]) continue;
    for (let k = 0; k < 3; k++) {
      const v = T[t * 3 + k];
      if (remap[v] < 0) {
        remap[v] = outV.length / 3;
        outV.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      }
      outT.push(remap[v]);
    }
  }
  return { vp: outV, tris: outT };
}
