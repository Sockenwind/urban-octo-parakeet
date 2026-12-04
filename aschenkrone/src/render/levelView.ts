import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { placed, type Rig } from '../art/kit';
import { valueNoise } from '../art/noise';
import { PAL } from '../art/palette';
import { floorTextures, wallTextures } from '../art/textures';
import {
  barrelGeometry,
  beamGeometry,
  bonesGeometry,
  buildBrazier,
  buildChest,
  buildLift,
  candleLayout,
  candlesGeometry,
  crateGeometry,
  crystalGeometry,
  railGeometry,
  rubbleGeometry,
  staticDecorMaterial,
} from '../art/models/props';
import type { FloorLayout } from '../world/dungeonGen';
import { WALL, type TileMap } from '../world/tilemap';
import { canInteract, type WorldObject } from '../game/entities';
import { mark } from '../core/perf';
import type { LightPool } from './lightPool';
import type { Particles } from './particles';
import type { SpriteBatch } from './spriteBatch';
import type { FlatBatch } from './flatBatch';

const WALL_H = 3.0;

function worldUvMaterial(params: THREE.MeshStandardMaterialParameters, span: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      {
        #ifdef USE_INSTANCING
        vec4 wpUv = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
        vec4 wpUv = modelMatrix * vec4(position, 1.0);
        #endif
        vec3 an = abs(normal);
        vec2 wuv = an.y > 0.5 ? wpUv.xz : (an.x > 0.5 ? wpUv.zy : wpUv.xy);
        wuv *= ${(1 / span).toFixed(5)};
        #ifdef USE_MAP
        vMapUv = wuv;
        #endif
        #ifdef USE_NORMALMAP
        vNormalMapUv = wuv;
        #endif
      }`,
    );
  };
  m.customProgramCacheKey = () => 'worlduv' + span;
  return m;
}

/** What the game view needs from a level (mine floor or settlement). */
export interface LevelLike {
  readonly group: THREE.Group;
  readonly flames: { x: number; y: number; z: number; s: number }[];
  update(dt: number, time: number, heroX: number, heroY: number, hoverObj: number): void;
  dispose(): void;
  addLights?(pool: LightPool, t: number): void;
  particles?(P: Particles, emitTick: boolean): void;
  glows?(glow: SpriteBatch, t: number): void;
  shadows?(S: FlatBatch): void;
  setHole?(x: number, y: number, r: number, depth: number): void;
}

export interface ObjectView {
  obj: WorldObject;
  rig: Rig;
  lid?: THREE.Group;
  wheel?: THREE.Group;
}

export class LevelView implements LevelLike {
  readonly group = new THREE.Group();
  readonly objectViews = new Map<number, ObjectView>();
  /** Positions of small static flames (candles, beam lamps) for glow sprites. */
  readonly flames: { x: number; y: number; z: number; s: number }[] = [];
  private walls!: THREE.InstancedMesh;
  private wallIndex!: Int32Array;
  private wallPos: { x: number; y: number; h: number; cur: number; target: number }[] = [];
  private lowered = new Set<number>();
  private tmpM = new THREE.Matrix4();

  constructor(
    readonly layout: FloorLayout,
    objects: WorldObject[],
  ) {
    floorTextures();
    wallTextures();
    mark('textures');
    this.buildFloor(layout.map);
    this.buildWalls(layout.map);
    this.buildDecor(layout);
    for (const o of objects) this.addObject(o);
  }

  private buildFloor(map: TileMap): void {
    const N = map.w;
    const ao = new Float32Array((N + 1) * (N + 1));
    for (let vy = 0; vy <= N; vy++)
      for (let vx = 0; vx <= N; vx++) {
        let d = 9;
        for (let ty = vy - 3; ty < vy + 3; ty++)
          for (let tx = vx - 3; tx < vx + 3; tx++) {
            if (map.get(tx, ty) !== WALL) continue;
            const cx = Math.max(tx, Math.min(vx, tx + 1));
            const cy = Math.max(ty, Math.min(vy, ty + 1));
            d = Math.min(d, Math.hypot(vx - cx, vy - cy));
          }
        const occl = 0.3 + 0.7 * Math.min(1, Math.pow(d / 2.2, 0.8));
        const vary = 0.8 + 0.35 * valueNoise(vx / 7, vy / 7, 9999, 3) + 0.1 * valueNoise(vx / 2.5, vy / 2.5, 9999, 5);
        ao[vy * (N + 1) + vx] = occl * vary;
      }
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const nrm: number[] = [];
    const span = floorTextures().span;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        if (map.get(x, y) === WALL) continue;
        const corners: [number, number][] = [
          [x, y],
          [x, y + 1],
          [x + 1, y + 1],
          [x, y],
          [x + 1, y + 1],
          [x + 1, y],
        ];
        for (const [cx, cy] of corners) {
          pos.push(cx, 0, cy);
          uv.push(cx / span, cy / span);
          const a = ao[cy * (N + 1) + cx];
          col.push(a, a * 0.97, a * 0.95);
          nrm.push(0, 1, 0);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const t = floorTextures();
    const mat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: 0.93, metalness: 0 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'floor';
    this.group.add(mesh);
  }

  private buildWalls(map: TileMap): void {
    const N = map.w;
    this.wallIndex = new Int32Array(N * N).fill(-1);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        if (!map.isVisibleWall(x, y)) continue;
        const h = WALL_H + (valueNoise(x / 2.3, y / 2.3, 9999, 77) - 0.5) * 0.7;
        this.wallIndex[y * N + x] = this.wallPos.length;
        this.wallPos.push({ x, y, h, cur: 1, target: 1 });
      }
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const n = box.getAttribute('normal');
    const p = box.getAttribute('position');
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let c: number;
      if (n.getY(i) > 0.5) c = 0.07;
      else c = 0.5 + 0.5 * p.getY(i);
      col[i * 3] = c;
      col[i * 3 + 1] = c * 0.97;
      col[i * 3 + 2] = c * 0.94;
    }
    box.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const t = wallTextures();
    const mat = worldUvMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), vertexColors: true, roughness: 0.95, metalness: 0 }, t.span);
    this.walls = new THREE.InstancedMesh(box, mat, Math.max(1, this.wallPos.length));
    this.walls.name = 'walls';
    this.wallPos.forEach((w, i) => this.writeWall(i, w.h));
    this.walls.instanceMatrix.needsUpdate = true;
    this.walls.computeBoundingSphere();
    this.group.add(this.walls);
  }

  private writeWall(i: number, h: number): void {
    const w = this.wallPos[i];
    this.tmpM.makeScale(1, h, 1);
    this.tmpM.setPosition(w.x + 0.5, 0, w.y + 0.5);
    this.walls.setMatrixAt(i, this.tmpM);
  }

  private buildDecor(L: FloorLayout): void {
    const parts: THREE.BufferGeometry[] = [];
    const rotPt = (lx: number, lz: number, rot: number, s: number) => ({ x: (lx * Math.cos(rot) + lz * Math.sin(rot)) * s, z: (-lx * Math.sin(rot) + lz * Math.cos(rot)) * s });
    for (const d of L.decor) {
      let g: THREE.BufferGeometry;
      switch (d.kind) {
        case 'beam':
          g = beamGeometry(d.v);
          if (d.v === 1) {
            const p = rotPt(0.45, 0.27, d.rot, d.s);
            this.flames.push({ x: d.x + p.x, y: 1.85, z: d.y + p.z, s: 0.7 });
          }
          break;
        case 'crystal':
          g = crystalGeometry(d.v);
          break;
        case 'barrel':
          g = barrelGeometry();
          break;
        case 'crate':
          g = crateGeometry();
          break;
        case 'rail':
          g = railGeometry();
          break;
        case 'bones':
          g = bonesGeometry(d.v);
          break;
        case 'candles':
          g = candlesGeometry(d.v);
          for (const c of candleLayout(d.v)) {
            const p = rotPt(c.x, c.z, d.rot, d.s);
            this.flames.push({ x: d.x + p.x, y: c.h + 0.05, z: d.y + p.z, s: 0.35 });
          }
          break;
        case 'rubble':
          g = rubbleGeometry(d.v);
          break;
      }
      parts.push(placed(g, d.x, 0, d.y, d.rot, d.s));
    }
    if (!parts.length) return;
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(merged, staticDecorMaterial());
    mesh.name = 'decor';
    this.group.add(mesh);
  }

  addObject(o: WorldObject): void {
    let rig: Rig;
    const v: Partial<ObjectView> = { obj: o };
    if (o.kind === 'brazier') rig = buildBrazier();
    else if (o.kind === 'chest') {
      rig = buildChest();
      v.lid = rig.joints.lid;
    } else {
      rig = buildLift();
      v.wheel = rig.joints.wheel;
    }
    rig.root.position.set(o.x, 0, o.y);
    if (o.kind === 'chest') {
      // face away from the nearest wall
      const m = this.layout.map;
      const tx = Math.floor(o.x);
      const ty = Math.floor(o.y);
      const ox = m.get(tx + 1, ty) === WALL ? -1 : m.get(tx - 1, ty) === WALL ? 1 : 0;
      const oy = m.get(tx, ty + 1) === WALL ? -1 : m.get(tx, ty - 1) === WALL ? 1 : 0;
      rig.root.rotation.y = Math.atan2(ox, oy);
    }
    if (o.kind === 'exit') rig.root.rotation.y = Math.PI / 4;
    v.rig = rig;
    this.group.add(rig.root);
    this.objectViews.set(o.id, v as ObjectView);
  }

  update(dt: number, time: number, heroX: number, heroY: number, hoverObj: number): void {
    // wall cutaway
    const map = this.layout.map;
    const N = map.w;
    const hx = Math.floor(heroX);
    const hy = Math.floor(heroY);
    const R = 9;
    const S = Math.SQRT1_2;
    for (let y = Math.max(0, hy - R); y <= Math.min(N - 1, hy + R); y++)
      for (let x = Math.max(0, hx - R); x <= Math.min(N - 1, hx + R); x++) {
        const i = this.wallIndex[y * N + x];
        if (i < 0) continue;
        const rx = x + 0.5 - heroX;
        const ry = y + 0.5 - heroY;
        const along = (rx + ry) * S;
        const lateral = Math.abs((rx - ry) * S);
        const lower = along > -0.2 && along < 8.5 && lateral < 2.2 + along * 0.42;
        const w = this.wallPos[i];
        w.target = lower ? 0.2 : 1;
        if (w.target !== w.cur) this.lowered.add(i);
      }
    let dirty = false;
    for (const i of this.lowered) {
      const w = this.wallPos[i];
      const rx = w.x - hx;
      const ry = w.y - hy;
      if (Math.abs(rx) > R || Math.abs(ry) > R) w.target = 1;
      const step = dt / 0.15;
      w.cur = w.cur < w.target ? Math.min(w.target, w.cur + step) : Math.max(w.target, w.cur - step);
      this.writeWall(i, w.h * w.cur);
      dirty = true;
      if (w.cur === w.target && w.target === 1) this.lowered.delete(i);
    }
    if (dirty) this.walls.instanceMatrix.needsUpdate = true;

    for (const v of this.objectViews.values()) {
      const o = v.obj;
      const u = v.rig.material.userData.u;
      const hover = o.id === hoverObj && canInteract(o);
      u.uAdd.value.setRGB(hover ? 0.35 : 0, hover ? 0.26 : 0, hover ? 0.1 : 0);
      if (o.kind === 'brazier') {
        const flick = 0.85 + Math.sin(time * 9 + o.id) * 0.08 + Math.sin(time * 23 + o.id * 3) * 0.06;
        u.uGlow.value = o.active ? flick * Math.min(1, o.t * 2) : 0;
        u.uDark.value = o.active ? 0 : 0.88;
      } else if (o.kind === 'chest' && v.lid) {
        const target = o.active ? -1.9 : 0;
        v.lid.rotation.x += (target - v.lid.rotation.x) * (1 - Math.exp(-8 * dt));
      } else if (o.kind === 'exit' && v.wheel) {
        v.wheel.rotation.x += dt * 0.6;
        u.uGlow.value = 0.8 + Math.sin(time * 3) * 0.2;
      }
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

export const LEVEL_COLORS = { fire: PAL.ember };
