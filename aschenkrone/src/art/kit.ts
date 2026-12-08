import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FigureMaterial } from './figureMaterial';

export type V3 = [number, number, number];

// ---- primitive helpers (low segment counts on purpose)
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
export const cone = (r: number, h: number, seg = 6) => new THREE.ConeGeometry(r, h, seg, 1);
export const sphere = (r: number, ws = 6, hs = 4) => new THREE.SphereGeometry(r, ws, hs);
export const ico = (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
export const octa = (r: number) => new THREE.OctahedronGeometry(r, 0);
export const dodeca = (r: number) => new THREE.DodecahedronGeometry(r, 0);
export const torus = (r: number, tube: number, rs = 4, ts = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, rs, ts, arc);
export function lathe(profile: [number, number][], seg = 7): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}
/** Extrude a 2D outline (x,y) along z by `depth`, centred on z. */
export function extrude(outline: [number, number][], depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export interface PartOpts {
  pos?: V3;
  rot?: V3;
  scale?: V3;
  /** Emissive strength of this part (uses the vertex colour as emissive colour). */
  glow?: number;
}

const tmpColor = new THREE.Color();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

/** Prepare a primitive: non-indexed, transformed, with colour and glow attributes, no UVs. */
export function prepare(geo: THREE.BufferGeometry, color: number, o: PartOpts = {}): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  tmpE.set(o.rot?.[0] ?? 0, o.rot?.[1] ?? 0, o.rot?.[2] ?? 0);
  tmpQ.setFromEuler(tmpE);
  tmpM.compose(
    new THREE.Vector3(o.pos?.[0] ?? 0, o.pos?.[1] ?? 0, o.pos?.[2] ?? 0),
    tmpQ,
    new THREE.Vector3(o.scale?.[0] ?? 1, o.scale?.[1] ?? 1, o.scale?.[2] ?? 1),
  );
  g.applyMatrix4(tmpM);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  const glow = new Float32Array(n);
  tmpColor.setHex(color);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpColor.r;
    col[i * 3 + 1] = tmpColor.g;
    col[i * 3 + 2] = tmpColor.b;
    glow[i] = o.glow ?? 0;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return g;
}

export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 1) return parts[0];
  const m = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return m;
}

export interface Rig {
  root: THREE.Group;
  joints: Record<string, THREE.Object3D>;
  meshes: THREE.Mesh[];
  sockets: Record<string, THREE.Object3D>;
  material: FigureMaterial;
  height: number;
}

interface JointSpec {
  parent: string | null;
  pos: V3;
  parts: THREE.BufferGeometry[];
}

/** Collects primitives per joint and merges them into one mesh per joint. */
export class FigureBuilder {
  private joints = new Map<string, JointSpec>();
  private sockets: { name: string; joint: string; pos: V3; rot?: V3 }[] = [];

  constructor() {
    this.joints.set('root', { parent: null, pos: [0, 0, 0], parts: [] });
  }

  joint(name: string, parent: string, pos: V3): this {
    this.joints.set(name, { parent, pos, parts: [] });
    return this;
  }

  add(joint: string, geo: THREE.BufferGeometry, color: number, o: PartOpts = {}): this {
    const j = this.joints.get(joint);
    if (!j) throw new Error(`unknown joint ${joint}`);
    j.parts.push(prepare(geo, color, o));
    return this;
  }

  /** Mirror helper: adds the part at +x and -x. */
  addPair(joint: string, mk: () => THREE.BufferGeometry, color: number, o: PartOpts): this {
    const p = o.pos ?? [0, 0, 0];
    this.add(joint, mk(), color, o);
    this.add(joint, mk(), color, { ...o, pos: [-p[0], p[1], p[2]], rot: o.rot ? [o.rot[0], -o.rot[1], -o.rot[2]] : undefined });
    return this;
  }

  socket(name: string, joint: string, pos: V3, rot?: V3): this {
    this.sockets.push({ name, joint, pos, rot });
    return this;
  }

  build(material: FigureMaterial, height: number): Rig {
    const groups: Record<string, THREE.Group> = {};
    const meshes: THREE.Mesh[] = [];
    for (const [name, spec] of this.joints) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(...spec.pos);
      groups[name] = g;
      if (spec.parts.length) {
        const mesh = new THREE.Mesh(mergeParts(spec.parts), material);
        mesh.name = name + '-mesh';
        g.add(mesh);
        meshes.push(mesh);
      }
    }
    for (const [name, spec] of this.joints) if (spec.parent) groups[spec.parent].add(groups[name]);
    const sockets: Record<string, THREE.Object3D> = {};
    for (const s of this.sockets) {
      const o = new THREE.Object3D();
      o.position.set(...s.pos);
      if (s.rot) o.rotation.set(...s.rot);
      groups[s.joint].add(o);
      sockets[s.name] = o;
    }
    // remember the rest pose so animation can be expressed as offsets
    for (const g of Object.values(groups)) g.userData.rest = { p: g.position.clone(), r: g.rotation.clone() };
    return { root: groups.root, joints: groups, meshes, sockets, material, height };
  }

  /** Merge everything (ignoring hierarchy offsets except joint positions) into a single static geometry. */
  buildStatic(): THREE.BufferGeometry {
    const all: THREE.BufferGeometry[] = [];
    const worldPos = (name: string): V3 => {
      const j = this.joints.get(name)!;
      if (!j.parent) return j.pos;
      const p = worldPos(j.parent);
      return [p[0] + j.pos[0], p[1] + j.pos[1], p[2] + j.pos[2]];
    };
    for (const [name, spec] of this.joints) {
      const off = worldPos(name);
      for (const part of spec.parts) {
        part.translate(off[0], off[1], off[2]);
        all.push(part);
      }
    }
    return mergeParts(all);
  }
}

/** Copy a static geometry with a transform applied (for placing props in the level). */
export function placed(geo: THREE.BufferGeometry, x: number, y: number, z: number, rotY: number, s: number): THREE.BufferGeometry {
  const g = geo.clone();
  tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(0, rotY, 0)), new THREE.Vector3(s, s, s));
  g.applyMatrix4(tmpM);
  return g;
}
