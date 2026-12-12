import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { twinFigureMaterial, type FigureMaterial } from './figureMaterial';
import { cone as coneGeo, prepare, type PartOpts, type Rig, type V3 } from './kit';
import { decimate, surfaceNets } from './mesher';
import { shadeFaces, type Paint } from './shading';
import { cone, len3, smax, smin, type Field, type Vec } from './sdf';

export type { Paint };

/**
 * Sculpted figures: per joint, shapes melt into one closed part (signed distance fields), meshed with surface nets and
 * shaded per face (occlusion from the whole figure, darker towards the ground, worn edges on metal). All parts form
 * one skinned mesh on the joints the procedural animation already moves (`render/anim.ts`): one draw call per figure.
 * Small hard details (candles, buckles) stay ordinary primitives on one joint. Built once per figure type; rigs share
 * the geometry.
 */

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

/** How a sculpted figure is made: registered in `figureSpecs.ts`, meshed once (in a worker) and shared by its rigs. */
export interface FigureSpec {
  /** joints and sockets: the ones `render/anim.ts` moves and attachments hang on */
  skeleton(): SculptFigure;
  /** the shapes, on that skeleton */
  sculpt(f: SculptFigure): void;
  mesh: MeshOpts;
  material: { roughness: number; metalness: number; transparent?: boolean; opacity?: number };
  height: number;
  /** per rig, after it is built (mirroring, scale) */
  finish?(rig: Rig): void;
}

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

  /** A hard spike (claw, horn, tooth) on one joint from its base `a` to its tip `b`, in figure space. */
  spike(joint: string, a: Vec, b: Vec, r: number, color: number, o: { sides?: number; glow?: number } = {}): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    const w = this.world(joint);
    const pos: V3 = [(a[0] + b[0]) / 2 - w[0], (a[1] + b[1]) / 2 - w[1], (a[2] + b[2]) / 2 - w[2]];
    return this.part(joint, coneGeo(r, len, o.sides ?? 4), color, { pos, rot: [e.x, e.y, e.z], glow: o.glow });
  }

  /**
   * A glowing crack: the points are carried along `dir` onto the surface of `F` (a part's shapes), a groove of half
   * width `w` is cut there and its faces take `color` with `glow`.
   */
  seam(bone: string, F: Field, pts: Vec[], dir: Vec, w: number, color: number, glow: number): this {
    const on = pts.map((p) => onSurface(F, p, dir, w * 0.4));
    for (let i = 1; i < on.length; i++) {
      this.cut(cone(on[i - 1], on[i], w, w), { bone, blend: w * 0.5 });
      this.paint(cone(on[i - 1], on[i], w * 1.3, w * 1.3), color, glow);
    }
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
      const { vp, tris } = o.tol ? decimate(net.vp, net.tris, o.tol, this.paintEdges(net.vp, net.tris)) : net;
      return this.shade(vp, tris, b, whole, o.cell, top);
    });
    for (const p of this.parts) geos.push(withBone(p.geo, p.bone));
    const geo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    geo.computeBoundingSphere();
    return geo;
  }

  /** The vertices where a painted area meets another colour: simplification keeps them, so trims and cracks stay crisp. */
  private paintEdges(vp: number[], tris: number[]): Uint8Array | undefined {
    if (!this.paints.length) return undefined;
    const nv = vp.length / 3;
    const cls = new Int16Array(nv).fill(-1);
    for (let v = 0; v < nv; v++)
      for (let i = 0; i < this.paints.length; i++) if (this.paints[i].f(vp[v * 3], vp[v * 3 + 1], vp[v * 3 + 2]) < 0) cls[v] = i;
    const pin = new Uint8Array(nv);
    for (let t = 0; t < tris.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = tris[t + k];
        const b = tris[t + ((k + 1) % 3)];
        if (cls[a] !== cls[b]) pin[a] = pin[b] = 1;
      }
    return pin;
  }

  private shade(vp: number[], tris: number[], bone: number, F: Field, h: number, top: number): THREE.BufferGeometry {
    const shapes = this.ops.filter((op) => op.bone === bone);
    const out = shadeFaces(vp, tris, shapes, this.paints, F, h, top);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out.pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(out.nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(out.col, 3));
    geo.setAttribute('glow', new THREE.BufferAttribute(out.glow, 1));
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
    setBody(mesh, geo);
    return { root, joints, meshes: [mesh], sockets, material, height };
  }
}

/** Gives a rig's skinned mesh its (shared) geometry; culling uses the rest pose, a little larger for swings. */
export function setBody(mesh: THREE.SkinnedMesh, geo: THREE.BufferGeometry): void {
  mesh.geometry = geo;
  mesh.boundingSphere = geo.boundingSphere!.clone();
  mesh.boundingSphere.radius *= 1.3;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Where a ray from `p` along `dir` enters `F`, pushed `inset` deeper (a point outside the shape stays where it is). */
export function onSurface(F: Field, p: Vec, dir: Vec, inset = 0): Vec {
  const l = len3(dir[0], dir[1], dir[2]);
  const [dx, dy, dz] = [dir[0] / l, dir[1] / l, dir[2] / l];
  let t = 0;
  for (let i = 0; i < 64; i++) {
    const d = F(p[0] + dx * t, p[1] + dy * t, p[2] + dz * t);
    if (d < 1e-4) break;
    t += Math.max(d, 1e-3);
    if (t > 2) return p;
  }
  t += inset;
  return [p[0] + dx * t, p[1] + dy * t, p[2] + dz * t];
}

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
