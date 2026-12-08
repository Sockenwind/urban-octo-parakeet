import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFigureMaterial, type FigureMaterial } from '../art/figureMaterial';
import { placed, type Rig } from '../art/kit';
import { buildFigure } from '../art/figures';
import { hubProp } from '../art/models/npcs';
import { buildBrazier, buildLift } from '../art/models/props';
import { valueNoise } from '../art/noise';
import { PAL } from '../art/palette';
import { floorTextures, groundTextures, type SurfaceTextures } from '../art/textures';
import { houseSpots, villageGeometry, villageGround } from '../cutscene/village';
import { HUB, type NpcId } from '../data/hub';
import type { WorldObject } from '../game/entities';
import type { FloorLayout } from '../world/dungeonGen';
import type { FlatBatch } from './flatBatch';
import type { LightPool, LightRequest } from './lightPool';
import type { ObjectView } from './levelView';
import type { Particles } from './particles';
import type { SpriteBatch } from './spriteBatch';

interface NpcView extends ObjectView {
  npc: NpcId;
  phase: number;
  look: number;
  /** Brann's hammer: last cycle position, to detect the strike */
  last: number;
}

const tv = new THREE.Vector3();

/**
 * The settlement "Letzte Flamme" as a walkable level: the intro village (from the shared plan)
 * on level ground, a paved square, the great fire, the lift and the four figures at work.
 */
export class HubView {
  readonly group = new THREE.Group();
  readonly objectViews = new Map<number, ObjectView>();
  /** glow sprites (world space) */
  readonly flames: { x: number; y: number; z: number; s: number }[] = [];
  private readonly ambient: LightRequest[] = [];
  private readonly chimneys: THREE.Vector3[] = [];
  /** called on each of Brann's hammer strikes (world x, z) – the anvil sound follows the animation */
  onStrike: ((x: number, z: number) => void) | null = null;
  private readonly fire = new THREE.Vector3();
  private readonly fireRig: Rig;
  private readonly staticMat: FigureMaterial;
  private sparks: THREE.Vector3[] = [];
  private heroX = 0;
  private heroY = 0;

  constructor(
    readonly layout: FloorLayout,
    objects: WorldObject[],
  ) {
    const plan = layout.hub!;
    const local = new THREE.Group();
    local.position.set(HUB.offsetX, 0, HUB.offsetZ);
    this.group.add(local);
    const W = (x: number, y: number, z: number) => new THREE.Vector3(x + HUB.offsetX, y, z + HUB.offsetZ);

    local.add(villageGround(true));
    local.add(this.disc(0, 4, 26, 0.004, groundTextures(), 0.9, 1.4, 'ground'));
    local.add(this.disc(plan.fire.x, plan.fire.z + 1, 9, 0.012, floorTextures(), 0.86, 3, 'paving'));

    const parts: THREE.BufferGeometry[] = [villageGeometry(plan)];
    const models = new Map<string, ReturnType<typeof hubProp>>();
    for (const p of plan.props) {
      if (!models.has(p.kind)) models.set(p.kind, hubProp(p.kind));
      const m = models.get(p.kind)!;
      parts.push(placed(m.geo, p.x, 0, p.z, p.rot, p.s));
      const c = Math.cos(p.rot);
      const s = Math.sin(p.rot);
      const at = (x: number, y: number, z: number) => W(p.x + x * c + z * s, y, p.z - x * s + z * c);
      for (const l of m.lights) {
        const w = at(l.x, l.y, l.z);
        this.ambient.push({ x: w.x, y: w.y, z: w.z, color: l.color, intensity: l.intensity, distance: l.distance, priority: 2, decay: 1.2 });
      }
      for (const f of m.flames) {
        const w = at(f.x, f.y, f.z);
        this.flames.push({ x: w.x, y: w.y, z: w.z, s: f.s });
      }
    }
    this.staticMat = makeFigureMaterial({ roughness: 0.88, metalness: 0.05 });
    const mesh = new THREE.Mesh(mergeGeometries(parts, false), this.staticMat);
    mesh.name = 'hub';
    local.add(mesh);
    for (const p of parts) p.dispose();
    for (const m of models.values()) m.geo.dispose();

    for (const h of plan.houses) {
      const s = houseSpots(h);
      const n = new THREE.Vector3(Math.sin(h.rot), 0, Math.cos(h.rot));
      const w = W(s.window.x, s.window.y, s.window.z);
      this.flames.push({ x: w.x, y: w.y, z: w.z, s: 0.75 });
      this.ambient.push({ x: w.x + n.x * 0.7, y: 2.0, z: w.z + n.z * 0.7, color: 0xffa050, intensity: 5, distance: 5, priority: 2, decay: 1.2 });
      this.chimneys.push(W(s.chimney.x, s.chimney.y + 0.3, s.chimney.z));
    }
    for (const f of plan.folk) {
      if (!f.lantern) continue;
      const c = Math.cos(f.rot);
      const s = Math.sin(f.rot);
      const w = W(f.x + 0.28 * c * f.s + 0.32 * s * f.s, 0.82 * f.s, f.z - 0.28 * s * f.s + 0.32 * c * f.s);
      this.flames.push({ x: w.x, y: w.y, z: w.z, s: 0.3 });
    }
    for (const x of [-2.4, 2.4]) {
      const w = W(plan.entrance.x + x, 3.5, plan.entrance.z + 0.45);
      this.flames.push({ x: w.x, y: w.y, z: w.z, s: 0.5 });
      this.ambient.push({ x: w.x, y: 3.2, z: w.z + 0.6, color: 0xffb060, intensity: 7, distance: 7, priority: 2, decay: 1.2 });
    }

    // the great fire
    this.fireRig = buildBrazier();
    this.fireRig.root.scale.setScalar(HUB.fireScale);
    this.fireRig.root.position.copy(W(plan.fire.x, 0, plan.fire.z));
    this.fireRig.material.userData.u.uGlow.value = 1;
    this.group.add(this.fireRig.root);
    this.fire.copy(W(plan.fire.x, 1.05 * HUB.fireScale, plan.fire.z));

    for (const o of objects) this.addObject(o);
  }

  /** Textured ground disc with a ragged edge that fades into the darkness around it. */
  private disc(cx: number, cz: number, R: number, y: number, tex: SurfaceTextures, rough: number, fadePow: number, name: string): THREE.Mesh {
    const seg = 72;
    const rings = 8;
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const pt = (ring: number, i: number): [number, number, number] => {
      const a = (i / seg) * Math.PI * 2;
      const edge = R * (0.86 + 0.14 * valueNoise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 1000, 61 + R));
      const r = (ring / rings) * edge;
      const k = ring / rings;
      const shade = (1 - Math.pow(k, fadePow) * 0.8) * (0.75 + 0.3 * valueNoise(cx + Math.sin(a) * r, cz + Math.cos(a) * r, 1000, 62));
      return [cx + Math.sin(a) * r, cz + Math.cos(a) * r, shade];
    };
    for (let ring = 0; ring < rings; ring++)
      for (let i = 0; i < seg; i++) {
        const q = [pt(ring, i), pt(ring, i + 1), pt(ring + 1, i + 1), pt(ring + 1, i)];
        for (const k of [0, 2, 1, 0, 3, 2]) {
          const [x, z, c] = q[k];
          pos.push(x, y, z);
          uv.push((x + HUB.offsetX) / tex.span, (z + HUB.offsetZ) / tex.span);
          col.push(c * 0.95, c * 0.9, c * 0.85);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.normalMap, vertexColors: true, roughness: rough, metalness: 0 });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = name;
    return mesh;
  }

  addObject(o: WorldObject): void {
    if (o.kind === 'exit') {
      const plan = this.layout.hub!;
      const rig = buildLift();
      rig.root.position.set(o.x, 0, o.y);
      rig.root.rotation.y = plan.lift.rot;
      rig.root.scale.setScalar(plan.lift.s);
      this.group.add(rig.root);
      this.objectViews.set(o.id, { obj: o, rig, wheel: rig.joints.wheel });
    } else if (o.kind === 'npc' && o.npc) {
      const rig = buildFigure(o.npc);
      rig.root.position.set(o.x, 0, o.y);
      rig.root.rotation.y = o.rot ?? 0;
      this.group.add(rig.root);
      const v: NpcView = { obj: o, rig, npc: o.npc, phase: o.id * 1.7, look: 0, last: 0 };
      this.objectViews.set(o.id, v);
    }
  }

  update(dt: number, time: number, heroX: number, heroY: number, hoverObj: number): void {
    this.heroX = heroX;
    this.heroY = heroY;
    const fu = this.fireRig.material.userData.u;
    fu.uGlow.value = 0.9 + Math.sin(time * 7) * 0.08 + Math.sin(time * 19) * 0.05;
    for (const v of this.objectViews.values()) {
      const o = v.obj;
      const u = v.rig.material.userData.u;
      const hover = o.id === hoverObj;
      u.uAdd.value.setRGB(hover ? 0.35 : 0, hover ? 0.26 : 0, hover ? 0.1 : 0);
      if (o.kind === 'exit' && v.wheel) {
        v.wheel.rotation.x += dt * 0.6;
        u.uGlow.value = 0.8 + Math.sin(time * 3) * 0.2;
      } else if ('npc' in v) this.animateNpc(v as NpcView, dt, time);
    }
  }

  private animateNpc(v: NpcView, dt: number, t: number): void {
    const j = v.rig.joints;
    const rest = (g: THREE.Object3D) => g.userData.rest as { p: THREE.Vector3; r: THREE.Euler };
    for (const g of [j.body, j.head, j.armL, j.armR]) {
      const r = rest(g);
      g.position.copy(r.p);
      g.rotation.copy(r.r);
    }
    const ph = t * 1.6 + v.phase;
    j.body.position.y += Math.sin(ph) * 0.012;
    j.body.rotation.x = Math.sin(ph) * 0.015;
    // turn the head towards the hero when they come close
    const o = v.obj;
    const dx = this.heroX - o.x;
    const dz = this.heroY - o.y;
    const d = Math.hypot(dx, dz);
    let want = 0;
    if (d < 6) {
      let a = Math.atan2(dx, dz) - (o.rot ?? 0);
      a = Math.atan2(Math.sin(a), Math.cos(a));
      want = Math.max(-0.9, Math.min(0.9, a));
    }
    v.look += (want - v.look) * (1 - Math.exp(-4 * dt));
    j.head.rotation.y = v.look;
    switch (v.npc) {
      case 'brann': {
        // two strikes on the anvil, then a pause
        const cyc = (t * 0.42 + v.phase) % 1;
        const p = cyc < 0.5 ? (cyc % 0.25) / 0.25 : 1;
        const lift = p < 0.6 ? Math.sin((p / 0.6) * Math.PI * 0.5) : 1 - ((p - 0.6) / 0.4) ** 2;
        j.armR.rotation.x = cyc < 0.5 ? -lift * 2.0 : -0.1;
        j.body.rotation.x += cyc < 0.5 ? 0.05 + (1 - lift) * 0.05 : 0.02;
        const sub = cyc < 0.5 ? Math.floor(cyc / 0.25) : 2;
        if (sub !== v.last && v.last < 2) {
          v.rig.sockets.tool.getWorldPosition(tv);
          this.sparks.push(tv.clone());
          this.onStrike?.(tv.x, tv.z);
        }
        v.last = sub;
        j.armL.rotation.x = -0.35;
        j.armL.rotation.z = -0.25;
        break;
      }
      case 'oswin':
        j.armR.rotation.x = -0.55 + Math.sin(t * 1.3 + v.phase) * 0.05;
        j.armL.rotation.x = -0.75;
        j.armL.rotation.z = 0.35;
        j.body.rotation.x += 0.12;
        break;
      case 'hedda':
        j.armL.rotation.x = -0.5;
        j.armL.rotation.z = 0.45;
        j.armR.rotation.x = -0.5;
        j.armR.rotation.z = -0.45;
        j.head.rotation.z = Math.sin(t * 0.7 + v.phase) * 0.06;
        break;
      case 'chronistin':
        j.armL.rotation.x = -0.9;
        j.armL.rotation.z = 0.2;
        j.armR.rotation.x = -0.95 + Math.sin(t * 5.1) * 0.06;
        j.armR.rotation.y = Math.sin(t * 2.3) * 0.12;
        j.head.rotation.x = 0.3;
        break;
    }
  }

  /** Light requests: the great fire, workplaces, windows, the lift and Oswin's lantern. */
  addLights(pool: LightPool, t: number): void {
    const f = 0.92 + Math.sin(t * 9.3) * 0.05 + Math.sin(t * 23.1) * 0.04;
    pool.add({ x: this.fire.x, y: this.fire.y + 3.2, z: this.fire.z, color: 0xff8a30, intensity: 26 * f, distance: 26, priority: 9, decay: 1 });
    for (const l of this.ambient) {
      const d = Math.hypot(l.x - this.heroX, l.z - this.heroY);
      const k = Math.max(0, Math.min(1, (17 - d) / 5));
      if (k <= 0) continue;
      const fl = 0.92 + Math.sin(t * 11 + l.x * 3.1) * 0.06;
      pool.add({ ...l, intensity: l.intensity * k * fl });
    }
    for (const v of this.objectViews.values()) {
      if ((v as NpcView).npc !== 'oswin') continue;
      v.rig.sockets.tool.getWorldPosition(tv);
      pool.add({ x: tv.x, y: tv.y + 0.3, z: tv.z + 0.2, color: 0xffc070, intensity: 4, distance: 4, priority: 2, decay: 1.2 });
    }
  }

  particles(P: Particles, emitTick: boolean): void {
    for (const s of this.sparks) P.emit({ x: s.x, y: s.y + 0.05, z: s.z, up: 2.2, spread: 1.6, grav: 6, life: 0.45, size: 0.06, color: PAL.emberLight, intensity: 5, count: 7, jitter: 0.05 });
    this.sparks.length = 0;
    if (!emitTick) return;
    const F = this.fire;
    P.emit({ x: F.x, y: F.y - 0.1, z: F.z, up: 2.6, spread: 0.8, grav: -1.4, life: 0.7, size: 0.75, sizeEnd: 0.08, color: PAL.emberDeep, colorEnd: PAL.blood, intensity: 1.2, count: 2, jitter: 1.1, drag: 1 });
    // tongues of the last flame: a yellow core that cools to red as it rises
    P.emit({ x: F.x, y: F.y, z: F.z, up: 3.2, spread: 0.35, grav: -1.8, life: 0.75, size: 0.5, sizeEnd: 0.06, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 0.75, count: 2, jitter: 0.8, drag: 1 });
    if (Math.random() < 0.6) P.emit({ x: F.x, y: F.y + 0.6, z: F.z, up: 4, spread: 1.4, grav: -0.6, life: 2.2, size: 0.06, color: PAL.emberLight, intensity: 4, count: 1, jitter: 0.8 });
    if (Math.random() < 0.25) P.emit({ x: F.x, y: F.y + 1.6, z: F.z, up: 1.2, spread: 0.3, grav: -0.5, life: 3.5, size: 0.9, sizeEnd: 2.6, color: 0x1a1614, add: false, alpha: 0.3, count: 1 });
    for (const c of this.chimneys) {
      if (Math.random() > 0.06) continue;
      P.emit({ x: c.x, y: c.y, z: c.z, up: 0.8, spread: 0.15, grav: -0.25, life: 4.5, size: 0.4, sizeEnd: 1.6, color: 0x2a2624, add: false, alpha: 0.28, count: 1 });
    }
  }

  glows(glow: SpriteBatch, t: number): void {
    const F = this.fire;
    glow.push(F.x, F.y + 0.5, F.z, 3.0 + Math.sin(t * 8) * 0.15, 0.55, 0.2, 0.05, 1);
    for (const v of this.objectViews.values()) {
      if (v.obj.kind === 'exit') {
        tv.set(0, 1.75, 0.6).applyMatrix4(v.rig.root.matrixWorld);
        glow.push(tv.x, tv.y, tv.z, 1.0, 1.2, 0.5, 0.15, 1);
      } else if ((v as NpcView).npc === 'oswin') {
        v.rig.sockets.tool.getWorldPosition(tv);
        glow.push(tv.x, tv.y, tv.z, 0.45, 1.6, 0.8, 0.3, 1);
      }
    }
  }

  shadows(S: FlatBatch): void {
    for (const v of this.objectViews.values()) if (v.obj.kind === 'npc') S.push(v.obj.x, 0.02, v.obj.y, 1.3, 1.3, 0, 1, 1, 1, 0.7);
  }

  /** See-through hole for buildings and props between the camera and the hero. */
  setHole(x: number, y: number, r: number, depth: number): void {
    this.staticMat.userData.u.uHole.value.set(x, y, r, depth);
    this.fireRig.material.userData.u.uHole.value.set(x, y, r, depth);
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}
