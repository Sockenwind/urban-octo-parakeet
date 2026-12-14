import * as THREE from 'three';
import type { Rig } from '../art/kit';
import { valueNoise } from '../art/noise';
import { PAL } from '../art/palette';
import { floorTextures, wallTextures, type SurfaceTextures } from '../art/textures';
import { ashlarTextures, marbleTextures } from '../art/cathedralTextures';
import { obsidianTextures, slagTextures } from '../art/coreTextures';
import { buildBrazier, buildChest, buildLift, buildPage, buildRune } from '../art/models/props';
import { buildDecorMesh } from './decorMesh';
import { ZONES, floorDef } from '../data/floors';
import type { FloorLayout } from '../world/dungeonGen';
import { ZONE_LOOK, type ZoneLook } from './zoneLook';
import type { LightRequest } from './lightPool';
import { WALL, type TileMap } from '../world/tilemap';
import { canInteract, type WorldObject } from '../game/entities';
import { mark } from '../core/perf';
import type { LightPool } from './lightPool';
import type { Particles } from './particles';
import type { SpriteBatch } from './spriteBatch';
import type { FlatBatch } from './flatBatch';

const WALL_H = 3.0;
/** Emissive strength of the core's glowing floor seams. */
const CORE_GLOW = 0.9;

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
  lid?: THREE.Object3D;
  wheel?: THREE.Object3D;
  sheets?: THREE.Object3D;
}

export class LevelView implements LevelLike {
  readonly group = new THREE.Group();
  readonly objectViews = new Map<number, ObjectView>();
  /** Positions of small static flames (candles, beam lamps) for glow sprites. */
  readonly flames: { x: number; y: number; z: number; s: number }[] = [];
  private walls!: THREE.InstancedMesh;
  private wallIndex!: Int32Array;
  private wallPos: { x: number; y: number; h: number; s: number; cur: number; target: number }[] = [];
  private lowered = new Set<number>();
  private tmpM = new THREE.Matrix4();
  private readonly look: ZoneLook;
  /** The cathedral (act 2) has marble, ashlar and round columns instead of rock and pillar blocks. */
  private readonly cathedral: boolean;
  /** The core (act 3): slag floor whose seams glow, walls of black glass. */
  private readonly core: boolean;
  private readonly floorTex: SurfaceTextures & { emissiveMap?: THREE.Texture };
  private floorMat!: THREE.MeshStandardMaterial;
  private readonly wallTex: SurfaceTextures;
  /** Small static lights of the room furnishings (altars, fire pits, lamps, big crystals). */
  private roomLights: LightRequest[] = [];
  /** Open glut in the core (pools, sun splinters): sparks rise from there. */
  private vents: { x: number; z: number; r: number }[] = [];
  private hx = 0;
  private hy = 0;

  constructor(
    readonly layout: FloorLayout,
    objects: WorldObject[],
  ) {
    const zone = floorDef(Math.max(1, layout.index)).zone;
    const style = ZONES[zone].style;
    this.cathedral = style === 'cathedral';
    this.core = style === 'core';
    this.floorTex = this.cathedral ? marbleTextures() : this.core ? slagTextures() : floorTextures();
    this.wallTex = this.cathedral ? ashlarTextures() : this.core ? obsidianTextures() : wallTextures();
    mark('textures');
    this.look = ZONE_LOOK[zone];
    this.buildFloor(layout.map);
    this.buildWalls(layout.map);
    const decor = buildDecorMesh(layout);
    if (decor.mesh) this.group.add(decor.mesh);
    this.flames.push(...decor.flames);
    this.roomLights = decor.lights;
    this.vents = decor.vents;
    this.objects = objects;
    for (const o of objects) this.addObject(o);
    this.seen = objects.length;
  }

  /** The floor's objects (runes are added while playing). */
  private objects: WorldObject[];
  private seen = 0;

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
    const span = this.floorTex.span;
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
          const f = this.look.floor;
          col.push(a * f[0], a * f[1], a * f[2]);
          nrm.push(0, 1, 0);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const t = this.floorTex;
    // polished marble catches the light a little
    const mat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), vertexColors: true, roughness: this.cathedral ? 0.62 : 0.93, metalness: 0 });
    // the core's slag still glows in its seams (the emissive map ignores the vertex shading on purpose)
    if (t.emissiveMap) {
      mat.emissiveMap = t.emissiveMap;
      mat.emissive.setRGB(1, 1, 1);
      mat.emissiveIntensity = CORE_GLOW;
    }
    this.floorMat = mat;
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
        this.wallPos.push({ x, y, h, s: 1, cur: 1, target: 1 });
      }
    // pillars of pillar halls: slimmer wall blocks, so they fade out like walls in front of the hero
    // (the cathedral's columns are round and part of the decor mesh)
    for (const p of this.cathedral ? [] : this.layout.pillars) {
      const x = Math.floor(p.x);
      const y = Math.floor(p.y);
      this.wallIndex[y * N + x] = this.wallPos.length;
      this.wallPos.push({ x, y, h: WALL_H + 0.2, s: 0.6, cur: 1, target: 1 });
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
      const f = this.look.wall;
      col[i * 3] = c * f[0];
      col[i * 3 + 1] = c * f[1];
      col[i * 3 + 2] = c * f[2];
    }
    box.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const t = this.wallTex;
    // black glass catches the lantern in sharp highlights, rock and ashlar stay dull
    const mat = worldUvMaterial({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), vertexColors: true, roughness: this.core ? 0.42 : 0.95, metalness: 0 }, t.span);
    this.walls = new THREE.InstancedMesh(box, mat, Math.max(1, this.wallPos.length));
    this.walls.name = 'walls';
    this.wallPos.forEach((w, i) => this.writeWall(i, w.h));
    this.walls.instanceMatrix.needsUpdate = true;
    this.walls.computeBoundingSphere();
    this.group.add(this.walls);
  }

  private writeWall(i: number, h: number): void {
    const w = this.wallPos[i];
    this.tmpM.makeScale(w.s, h, w.s);
    this.tmpM.setPosition(w.x + 0.5, 0, w.y + 0.5);
    this.walls.setMatrixAt(i, this.tmpM);
  }

  /** Room lights near the hero compete for the light pool with the lowest priority. */
  addLights(pool: LightPool, t: number): void {
    for (const l of this.roomLights) {
      if (Math.abs(l.x - this.hx) > 14 || Math.abs(l.z - this.hy) > 14) continue;
      l.intensity = (l.color === 0xd8cce6 ? 3 : 4.4) * (0.9 + Math.sin(t * 7 + l.x * 3) * 0.06 + Math.sin(t * 17 + l.z) * 0.04);
      pool.add(l);
    }
  }

  /** The core: ash drifting down through the lantern light, a few embers rising, sparks over open glut. */
  particles(P: Particles, emitTick: boolean): void {
    if (!this.core || !emitTick) return;
    if (Math.random() < 0.75) {
      const x = this.hx + (Math.random() - 0.5) * 18;
      const z = this.hy + (Math.random() - 0.5) * 18;
      P.emit({ x, y: 2.2 + Math.random() * 2.2, z, vx: 0.16, vz: 0.06, vy: -0.24, spread: 0.1, life: 7, size: 0.09, sizeEnd: 0.07, color: PAL.bone, intensity: 0.7, add: false, alpha: 0.8, drag: 0.04, count: 1 });
    }
    if (Math.random() < 0.18) {
      const x = this.hx + (Math.random() - 0.5) * 16;
      const z = this.hy + (Math.random() - 0.5) * 16;
      P.emit({ x, y: 0.3, z, vx: 0.1, vy: 0.35, spread: 0.12, life: 4.5, size: 0.035, sizeEnd: 0.02, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 2.6, drag: 0.05, count: 1 });
    }
    for (const v of this.vents) {
      if (Math.abs(v.x - this.hx) > 12 || Math.abs(v.z - this.hy) > 12 || Math.random() > 0.14) continue;
      P.emit({ x: v.x, y: 0.12, z: v.z, up: 1.3, spread: 0.3, grav: -0.3, life: 1.6, size: 0.05, sizeEnd: 0.015, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 3, count: 1, jitter: v.r * 1.6 });
    }
  }

  addObject(o: WorldObject): void {
    let rig: Rig;
    const v: Partial<ObjectView> = { obj: o };
    if (o.kind === 'brazier') rig = buildBrazier();
    else if (o.kind === 'page') {
      rig = buildPage();
      v.sheets = rig.joints.sheets;
    } else if (o.kind === 'rune') {
      rig = buildRune();
      v.sheets = rig.joints.stone;
    } else if (o.kind === 'chest') {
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
    if (o.kind === 'page') rig.root.rotation.y = (o.id * 2.39) % (Math.PI * 2);
    v.rig = rig;
    this.group.add(rig.root);
    this.objectViews.set(o.id, v as ObjectView);
  }

  update(dt: number, time: number, heroX: number, heroY: number, hoverObj: number): void {
    while (this.seen < this.objects.length) this.addObject(this.objects[this.seen++]);
    this.hx = heroX;
    this.hy = heroY;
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
    // the glut under the slag breathes slowly
    if (this.core) this.floorMat.emissiveIntensity = CORE_GLOW * (0.8 + 0.2 * Math.sin(time * 0.9) * Math.sin(time * 0.37 + 1));

    for (const v of this.objectViews.values()) {
      const o = v.obj;
      const u = v.rig.material.userData.u;
      const hover = o.id === hoverObj && canInteract(o);
      u.uAdd.value.setRGB(hover ? 0.35 : 0, hover ? 0.26 : 0, hover ? 0.1 : 0);
      if (o.kind === 'brazier') {
        const flick = 0.85 + Math.sin(time * 9 + o.id) * 0.08 + Math.sin(time * 23 + o.id * 3) * 0.06;
        // primed (the Erloschene stands by it): the coals flare, ready to be set off
        u.uGlow.value = o.active ? flick * Math.min(1, o.t * 2) * (o.primed ? 1.4 + Math.sin(time * 8) * 0.3 : 1) : 0;
        u.uDark.value = o.active ? 0 : 0.88;
      } else if (o.kind === 'chest' && v.lid) {
        const target = o.active ? -1.9 : 0;
        v.lid.rotation.x += (target - v.lid.rotation.x) * (1 - Math.exp(-8 * dt));
      } else if (o.kind === 'rune' && v.sheets) {
        v.rig.root.visible = !o.active;
        v.sheets.position.y = 0.62 + Math.sin(time * 2 + o.id) * 0.06;
        v.sheets.rotation.y += dt * 1.2;
        u.uGlow.value = 0.75 + Math.sin(time * 3.1 + o.id) * 0.25;
      } else if (o.kind === 'page' && v.sheets) {
        v.sheets.visible = !o.active;
        u.uGlow.value = 0.7 + Math.sin(time * 2.2 + o.id) * 0.3;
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
