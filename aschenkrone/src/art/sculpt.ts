import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { twinFigureMaterial, type FigureMaterial } from './figureMaterial';
import { prepare, type PartOpts, type Rig, type V3 } from './kit';
import { decimate, surfaceNets } from './mesher';
import { hash3, len3, smax, smin, type Field, type Vec } from './sdf';

/**
 * Sculpted figures: per joint, shapes melt into one closed part (signed distance fields), meshed with surface nets and
 * shaded per face (occlusion from the whole figure, darker towards the ground, worn edges on metal). All parts form
 * one skinned mesh on the joints the procedural animation already moves (`render/anim.ts`): one draw call per figure.
 * Small hard details (candles, buckles) stay ordinary primitives on one joint. Built once per figure type; rigs share
 * the geometry.
 */
export type Paint = number | ((x: number, y: number, z: number) => number);

export interface ShapeOpts {
  bone: string;
  color: Paint;
  /** smooth blend with what is already there (m); 0 = a hard seam like overlapping plates */
  blend?: number;
  glow?: number;
  /** worn plate: convex edges are lightened */
  metal?: boolean;
}

interface AddOp {
  cut: false;
  f: Field;
  k: number;
  bone: number;
  color: Paint;
  glow: number;
  metal: boolean;
}
interface CutOp {
  cut: true;
  f: Field;
  k: number;
  bone: number;
}

export interface MeshOpts {
  /** grid cell (m): the size of the facets */
  cell: number;
  min: Vec;
  max: Vec;
  /** simplification: how far (m, summed over the merged planes) the surface may move; 0 keeps every facet */
  tol?: number;
}

const AO: [number, number][] = [
  [0.05, 0.35],
  [0.1, 0.3],
  [0.2, 0.25],
];
const col = new THREE.Color();

export class SculptFigure {
  private readonly joints = new Map<string, { parent: string; pos: V3; world: Vec; index: number }>();
  private readonly ops: (AddOp | CutOp)[] = [];
  private readonly paints: { f: Field; color: Paint; glow: number }[] = [];
  private readonly parts: { geo: THREE.BufferGeometry; bone: number }[] = [];
  private readonly sockets: { name: string; joint: string; pos: V3; rot?: V3 }[] = [];

  joint(name: string, parent: string, pos: V3): this {
    const p = parent === 'root' ? [0, 0, 0] : this.world(parent);
    this.joints.set(name, { parent, pos, world: [p[0] + pos[0], p[1] + pos[1], p[2] + pos[2]], index: this.joints.size });
    return this;
  }

  /** Rest position of a joint in figure space, optionally plus an offset. */
  world(name: string, off: Vec = [0, 0, 0]): Vec {
    const j = this.joints.get(name);
    if (!j) throw new Error(`unknown joint ${name}`);
    return [j.world[0] + off[0], j.world[1] + off[1], j.world[2] + off[2]];
  }

  add(f: Field, o: ShapeOpts): this {
    this.ops.push({ cut: false, f, k: o.blend ?? 0.04, bone: this.bone(o.bone), color: o.color, glow: o.glow ?? 0, metal: !!o.metal });
    return this;
  }

  /** Carves `f` out of what this joint's part has so far. */
  cut(f: Field, o: { bone: string; blend?: number }): this {
    this.ops.push({ cut: true, f, k: o.blend ?? 0.01, bone: this.bone(o.bone) });
    return this;
  }

  /** Recolours the faces whose centre lies inside `f` (trims, stripes, soot) without changing the shape. */
  paint(f: Field, color: Paint, glow = 0): this {
    this.paints.push({ f, color, glow });
    return this;
  }

  /** A hard-edged primitive on one joint; `o.pos` is relative to the joint, as with `FigureBuilder`. */
  part(joint: string, geo: THREE.BufferGeometry, color: number, o: PartOpts = {}): this {
    const g = prepare(geo, color, o);
    const w = this.world(joint);
    g.translate(w[0], w[1], w[2]);
    this.parts.push({ geo: g, bone: this.bone(joint) });
    return this;
  }

  socket(name: string, joint: string, pos: V3, rot?: V3): this {
    this.sockets.push({ name, joint, pos, rot });
    return this;
  }

  private bone(name: string): number {
    const j = this.joints.get(name);
    if (!j) throw new Error(`unknown joint ${name}`);
    return j.index;
  }

  /** The part of one joint: its shapes melt together, cuts carve it. */
  private partField(bone: number): Field {
    const ops = this.ops.filter((o) => o.bone === bone);
    return (x, y, z) => {
      let d = 1e9;
      for (const op of ops) {
        // a shape whose bounding sphere is out of blend reach cannot change the sum
        const b = op.f.bound;
        if (b) {
          const lb = len3(x - b[0], y - b[1], z - b[2]) - b[3];
          if (op.cut ? lb + d >= op.k : lb >= d + op.k) continue;
        }
        const v = op.f(x, y, z);
        if (op.cut) d = op.k > 0 ? smax(d, -v, op.k) : Math.max(d, -v);
        else d = op.k > 0 ? smin(d, v, op.k) : Math.min(d, v);
      }
      return d;
    };
  }

  /**
   * Meshes each joint's part, shades it and merges the hard parts: one skinned geometry, every vertex on one joint.
   * Parts are closed on their own, so a raised arm never opens a hole where it touched the body.
   */
  geometry(o: MeshOpts): THREE.BufferGeometry {
    const bones = [...new Set(this.ops.filter((op) => !op.cut).map((op) => op.bone))];
    const fields = bones.map((b) => this.partField(b));
    // occlusion looks at the whole figure: an arm darkens the flank it hangs against
    const whole: Field = (x, y, z) => {
      let d = 1e9;
      for (const f of fields) d = Math.min(d, f(x, y, z));
      return d;
    };
    const top = o.max[1];
    const geos = bones.map((b, i) => {
      const net = surfaceNets(fields[i], o.min, o.max, o.cell);
      const { vp, tris } = o.tol ? decimate(net.vp, net.tris, o.tol) : net;
      return this.shade(vp, tris, b, whole, o.cell, top);
    });
    for (const p of this.parts) geos.push(withBone(p.geo, p.bone));
    const geo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    geo.computeBoundingSphere();
    return geo;
  }

  private shade(vp: number[], tris: number[], bone: number, F: Field, h: number, top: number): THREE.BufferGeometry {
    const ops = this.ops.filter((op): op is AddOp => !op.cut && op.bone === bone);
    const nt = tris.length / 3;
    const pos = new Float32Array(nt * 9);
    const nor = new Float32Array(nt * 9);
    const colr = new Float32Array(nt * 9);
    const glow = new Float32Array(nt * 3);
    const e = h * 0.6;
    for (let t = 0; t < nt; t++) {
      const a = tris[t * 3] * 3;
      const b = tris[t * 3 + 1] * 3;
      const c = tris[t * 3 + 2] * 3;
      const ux = vp[b] - vp[a];
      const uy = vp[b + 1] - vp[a + 1];
      const uz = vp[b + 2] - vp[a + 2];
      const wx = vp[c] - vp[a];
      const wy = vp[c + 1] - vp[a + 1];
      const wz = vp[c + 2] - vp[a + 2];
      let nx = uy * wz - uz * wy;
      let ny = uz * wx - ux * wz;
      let nz = ux * wy - uy * wx;
      const nl = len3(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const cx = vp[a] + (ux + wx) / 3;
      const cy = vp[a + 1] + (uy + wy) / 3;
      const cz = vp[a + 2] + (uz + wz) / 3;
      // the face belongs to the shape its centre lies deepest in
      let owner = ops[0];
      let best = 1e9;
      for (const op of ops) {
        const bs = op.f.bound;
        if (bs && len3(cx - bs[0], cy - bs[1], cz - bs[2]) - bs[3] >= best) continue;
        const v = op.f(cx, cy, cz);
        if (v < best) {
          best = v;
          owner = op;
        }
      }
      let paint: Paint = owner.color;
      let g = owner.glow;
      for (const p of this.paints)
        if (p.f(cx, cy, cz) < 0) {
          paint = p.color;
          g = p.glow;
        }
      col.setHex(typeof paint === 'number' ? paint : paint(cx, cy, cz));
      // occlusion: how much of the figure closes in along the (smooth) field normal
      let gx = F(cx + e, cy, cz) - F(cx - e, cy, cz);
      let gy = F(cx, cy + e, cz) - F(cx, cy - e, cz);
      let gz = F(cx, cy, cz + e) - F(cx, cy, cz - e);
      const gl = len3(gx, gy, gz) || 1;
      gx /= gl;
      gy /= gl;
      gz /= gl;
      let occ = 0;
      for (const [s, wt] of AO) occ += (Math.max(0, s - F(cx + gx * s, cy + gy * s, cz + gz * s)) / s) * wt;
      let k = Math.max(0.38, 1 - occ * 1.3);
      k *= 0.68 + 0.32 * Math.min(1, Math.max(0, cy / (top * 0.55)));
      k *= 0.96 + 0.08 * hash3(cx * 13, cy * 13, cz * 13);
      if (owner.metal && g === 0) {
        // worn plate: convex edges (positive curvature of the field) catch the light
        const lap = (F(cx + e, cy, cz) + F(cx - e, cy, cz) + F(cx, cy + e, cz) + F(cx, cy - e, cz) + F(cx, cy, cz + e) + F(cx, cy, cz - e) - 6 * F(cx, cy, cz)) / (e * e);
        const wear = Math.min(0.45, Math.max(0, lap * 0.016 - 0.15));
        col.lerp(WHITE, wear * 0.14);
        k = Math.min(1, k + wear * 0.12);
      }
      if (g > 0) k = Math.max(k, 0.85);
      for (let v = 0; v < 3; v++) {
        const vi = tris[t * 3 + v] * 3;
        const ov = t * 9 + v * 3;
        pos[ov] = vp[vi];
        pos[ov + 1] = vp[vi + 1];
        pos[ov + 2] = vp[vi + 2];
        nor[ov] = nx;
        nor[ov + 1] = ny;
        nor[ov + 2] = nz;
        colr[ov] = col.r * k;
        colr[ov + 1] = col.g * k;
        colr[ov + 2] = col.b * k;
        glow[t * 3 + v] = g;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    return withBone(geo, bone);
  }

  /** A rig around a (shared) geometry from `geometry()`: bones for the joints, sockets, one skinned mesh. */
  rig(geo: THREE.BufferGeometry, material: FigureMaterial, height: number): Rig {
    const root = new THREE.Group();
    root.name = 'root';
    const joints: Record<string, THREE.Object3D> = { root };
    const bones: THREE.Bone[] = [];
    for (const [name, j] of this.joints) {
      const b = new THREE.Bone();
      b.name = name;
      b.position.set(...j.pos);
      joints[name] = b;
      bones.push(b);
    }
    for (const [name, j] of this.joints) joints[j.parent].add(joints[name]);
    const sockets: Record<string, THREE.Object3D> = {};
    for (const s of this.sockets) {
      const o = new THREE.Object3D();
      o.position.set(...s.pos);
      if (s.rot) o.rotation.set(...s.rot);
      joints[s.joint].add(o);
      sockets[s.name] = o;
    }
    for (const g of Object.values(joints)) g.userData.rest = { p: g.position.clone(), r: g.rotation.clone() };
    // the body skins with its own program; weapons and shields keep `material` – both share the uniforms
    const mesh = new THREE.SkinnedMesh(geo, twinFigureMaterial(material));
    mesh.name = 'sculpt-mesh';
    root.add(mesh);
    root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones));
    // culling uses the rest pose, a little larger for swings
    mesh.boundingSphere = geo.boundingSphere!.clone();
    mesh.boundingSphere.radius *= 1.3;
    return { root, joints, meshes: [mesh], sockets, material, height };
  }
}

const WHITE = new THREE.Color(0xffffff);

function withBone(geo: THREE.BufferGeometry, bone: number): THREE.BufferGeometry {
  const n = geo.getAttribute('position').count;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    si[i * 4] = bone;
    sw[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return geo;
}
