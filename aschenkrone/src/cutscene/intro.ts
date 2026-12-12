import * as THREE from 'three';
import type { Rig } from '../art/kit';
import { buildHero } from '../art/figures';
import { buildPrismGeometry } from '../art/models/shields';
import { buildWeaponGeometry } from '../art/models/weapons';
import { PAL } from '../art/palette';
import { BASE_BY_ID } from '../data/bases';
import type { ClassId } from '../data/classes';
import { T } from '../i18n/de';
import { poseEnemy, poseHero } from '../render/anim';
import { LightPool } from '../render/lightPool';
import { Particles } from '../render/particles';
import type { RenderCore } from '../render/renderer';
import { buildMine, type MineSet } from './mineSet';
import { CUTS, INTRO_TIMES as K, subtitles } from './introScript';
import { makeRange, makeSky, rangeHeightAt } from './terrain';
import { buildVillage, type VillageSet } from './village';

type V3 = [number, number, number];
interface Key {
  t: number;
  p: V3;
  l: V3;
}

const v3 = (a: V3) => new THREE.Vector3(...a);
const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerpC = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);

function catmull(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

function camAt(keys: Key[], t: number, out: { p: THREE.Vector3; l: THREE.Vector3 }): void {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
  const a = keys[Math.max(0, i - 1)];
  const b = keys[i];
  const c = keys[i + 1];
  const d = keys[Math.min(keys.length - 1, i + 2)];
  let u = Math.max(0, Math.min(1, (t - b.t) / (c.t - b.t)));
  if (keys.length === 2) u = u * u * (3 - 2 * u);
  for (let k = 0; k < 3; k++) {
    out.p.setComponent(k, catmull(a.p[k], b.p[k], c.p[k], d.p[k], u));
    out.l.setComponent(k, catmull(a.l[k], b.l[k], c.l[k], d.l[k], u));
  }
}

const SUN: V3 = [14, 62, -230];
const SHOTS: { from: number; keys: Key[] }[] = [
  {
    from: 0,
    keys: [
      { t: 0, p: [0, 24, 84], l: [6, 36, -150] },
      { t: K.fall, p: [-2, 21, 68], l: [6, 34, -150] },
    ],
  },
  {
    from: K.village,
    keys: [
      { t: K.village, p: [38, 14, 46], l: [0, 8, -6] },
      { t: K.mine, p: [20, 8, 32], l: [0, 7, -6] },
    ],
  },
  {
    from: K.mine,
    keys: [
      { t: K.mine, p: [5.5, 1.75, 34.5], l: [5.5, 1.3, 10] },
      { t: K.hero, p: [5.5, 1.6, 30.5], l: [5.5, 1.15, 12] },
    ],
  },
  {
    from: K.hero,
    keys: [
      { t: K.hero, p: [4.2, 1.9, 6.4], l: [0, 1.3, 2.2] },
      { t: K.ignite, p: [3.3, 1.55, 5.2], l: [0, 1.05, 3.0] },
      { t: K.walk, p: [2.7, 2.1, 6.6], l: [0.6, 1.25, 1.2] },
      { t: K.title, p: [8, 4.4, 10.5], l: [4, 1.3, -5] },
      { t: K.end, p: [17, 23, 36], l: [2, 1.5, -7] },
    ],
  },
];

export interface IntroHooks {
  /** Called once when the intro has finished (or was skipped). */
  onDone?: () => void;
}

/** The intro cutscene: six shots told with the game's own models, lights and particles. */
export class Intro {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 1500);
  readonly duration = K.end;
  time = 0;
  done = false;
  readonly overlay: HTMLDivElement;
  private sky = makeSky();
  private range = makeRange();
  private village: VillageSet;
  private mine: MineSet;
  private hero: Rig;
  private readonly weaver: boolean;
  private readonly subs: [number, number, string][];
  private heart: THREE.Mesh;
  private particles: Particles;
  private pool: LightPool;
  private hemi = new THREE.HemisphereLight(0x8a7aa8, 0x2a1a14, 1.6);
  private dir = new THREE.DirectionalLight(0xffc890, 2.4);
  private impact: THREE.Vector3;
  private heartFrom = v3(SUN);
  private cam = { p: new THREE.Vector3(), l: new THREE.Vector3() };
  private sub: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private emitAcc = 0;
  private heroPos = new THREE.Vector3(0, 0, 3.2);
  private heroStride = 0;
  private lanternGlow = 0;
  private fog = new THREE.FogExp2(0x6a4a50, 0.0025);

  constructor(
    private readonly core: RenderCore,
    uiRoot: HTMLElement,
    private readonly hooks: IntroHooks = {},
    opts: { capture?: boolean; cls?: ClassId } = {},
  ) {
    const s = this.scene;
    s.background = new THREE.Color(0x000000);
    s.fog = this.fog;
    s.add(this.sky, this.range, this.hemi, this.dir, this.dir.target);
    this.village = buildVillage();
    this.mine = buildMine();
    this.mine.group.position.set(0, 0, 0);
    s.add(this.village.group, this.mine.group);
    // the hero of the chosen class, with the gear it starts with
    this.weaver = opts.cls === 'weberin';
    this.subs = subtitles(opts.cls ?? 'ritter');
    this.hero = buildHero(this.weaver ? null : undefined, opts.cls);
    this.hero.root.rotation.order = 'YXZ';
    const base = this.weaver ? BASE_BY_ID.weidenrute : BASE_BY_ID.kurzschwert;
    const w = new THREE.Mesh(buildWeaponGeometry({ kind: base.weapon!.kind, tint: base.tint, rarity: 'common' }), this.hero.material);
    w.rotation.x = Math.PI / 2 - 0.75;
    this.hero.sockets.hand.add(w);
    if (this.weaver) this.hero.sockets.shield.add(new THREE.Mesh(buildPrismGeometry({ tint: BASE_BY_ID.salzprisma.tint, rarity: 'common' }), this.hero.material));
    s.add(this.hero.root);
    this.heart = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), fog: false }));
    s.add(this.heart);
    this.particles = new Particles(s, 4000);
    this.pool = new LightPool(s, 8);
    this.impact = new THREE.Vector3(-34, 0, -150);
    this.impact.y = rangeHeightAt(this.range, this.impact.x, this.impact.z) + 1;

    this.overlay = document.createElement('div');
    this.overlay.className = 'intro ui-block';
    this.overlay.innerHTML = `
      <div class="bar top"></div><div class="bar bottom"></div>
      <div class="sub"></div>
      <div class="ititle"><h1>${T.title}</h1></div>
      ${opts.capture ? '' : `<div class="skip">${T.intro.skip}</div>`}`;
    this.sub = this.overlay.querySelector('.sub')!;
    this.titleEl = this.overlay.querySelector('.ititle')!;
    uiRoot.appendChild(this.overlay);
  }

  /** Advance by dt seconds (variable step, realtime). */
  update(dt: number): void {
    if (this.done) return;
    this.time += dt;
    this.apply(dt);
    if (this.time >= this.duration) this.finish();
  }

  /** Deterministic stepping for video capture: advance in 1/60 s steps up to time t. */
  seek(t: number): void {
    while (this.time + 1 / 60 <= t + 1e-6) {
      this.time += 1 / 60;
      this.apply(1 / 60);
    }
  }

  render(): void {
    this.core.renderScene(this.scene, this.camera, this.time);
  }

  /** Free geometry and materials (shared textures stay cached). */
  dispose(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }

  finish(): void {
    if (this.done) return;
    this.done = true;
    const u = this.core.grade.uniforms;
    u.uFade.value = 0;
    this.overlay.remove();
    this.hooks.onDone?.();
  }

  private apply(dt: number): void {
    const t = this.time;
    const P = this.particles;
    const pool = this.pool;
    const outdoor = t < K.mine || t >= K.hero;
    const inVillage = t >= K.village && t < K.mine;
    const heroShot = t >= K.hero;
    const opening = t < K.village;

    this.sky.visible = outdoor;
    this.range.visible = outdoor;
    this.village.group.visible = inVillage || heroShot;
    this.mine.group.visible = !outdoor;
    this.hero.root.visible = heroShot;
    this.heart.visible = t >= K.fall && t < K.impact;
    this.scene.background = outdoor ? null : new THREE.Color(0x000000);

    // ---------------- camera
    const shot = [...SHOTS].reverse().find((s) => t >= s.from)!;
    camAt(shot.keys, t, this.cam);
    const camP = this.cam.p.clone();
    const camL = this.cam.l.clone();
    // the opening shots follow the falling heart
    const heartPos = this.heartPos(t);
    if (opening && t >= K.fall) {
      const k = sstep(K.fall, K.fall + 1.2, t);
      camL.lerp(t < K.impact ? heartPos : this.impact.clone().add(new THREE.Vector3(0, 14, 0)), 0.75 * k);
      camP.add(new THREE.Vector3(-4, -2, -6).multiplyScalar(sstep(K.fall, K.impact + 2, t)));
    }
    // impact shake
    if (t >= K.impact && t < K.impact + 2) {
      const s = (1 - (t - K.impact) / 2) ** 2 * 1.6;
      camP.add(new THREE.Vector3(Math.sin(t * 47) * s, Math.sin(t * 53 + 1) * s * 0.7, Math.sin(t * 41 + 2) * s));
    }
    this.camera.position.copy(camP);
    this.camera.lookAt(camL);
    this.camera.updateMatrixWorld();
    this.sky.position.copy(camP);

    // ---------------- sky, fog, ambient light
    const sk = this.sky.material.uniforms;
    sk.uTime.value = t;
    sk.uSunDir.value.copy(v3(SUN).sub(camP).normalize());
    sk.uSunSize.value = 0.0045;
    sk.uGlowDir.value.copy(this.impact.clone().sub(camP).normalize());
    const night = opening ? sstep(K.falter, K.impact + 1.5, t) : 1;
    const falter = t >= K.falter && t < K.fall ? 0.65 + 0.35 * Math.abs(Math.sin((t - K.falter) * 3.7)) : 1;
    sk.uSunGlow.value = opening ? (t < K.fall ? falter : Math.max(0, 1 - (t - K.fall) * 3)) : 0;
    sk.uTop.value.copy(lerpC(0x1c1a3a, 0x07060e, night));
    sk.uHorizon.value.copy(lerpC(0xe8823a, opening ? 0x3a1820 : 0x2a1622, night));
    sk.uGlow.value = opening ? sstep(K.impact, K.impact + 1.5, t) * 1.2 : 0.75;
    this.fog.color.copy(outdoor ? lerpC(0x6a4a50, 0x0d0a10, night) : new THREE.Color(0x000000));
    this.fog.density = outdoor ? (opening ? 0.0025 + night * 0.001 : 0.008) : 0.042;
    this.hemi.color.copy(lerpC(0x8a7aa8, 0x3c3460, night));
    this.hemi.groundColor.setHex(outdoor ? 0x1a1210 : 0x0c0a0c);
    if (!outdoor) this.hemi.color.setHex(0x4a4070);
    this.hemi.intensity = outdoor ? 1.6 + (inVillage || heroShot ? 1.6 : 0) - night * 0.4 : 8;
    this.dir.color.copy(lerpC(0xffc890, 0x5a5090, night));
    this.dir.intensity = outdoor ? 2.4 * (1 - night) * falter + 0.5 * night : 0;
    this.dir.position.copy(camP).add(sk.uSunDir.value.clone().multiplyScalar(100));
    this.dir.target.position.copy(camP);

    // ---------------- per-shot action
    pool.begin();
    this.emitAcc += dt;
    const tick = this.emitAcc >= 1 / 30;
    if (tick) this.emitAcc = 0;
    if (opening) this.opening(t, tick, heartPos);
    if (inVillage || heroShot) this.villageLife(t, tick);
    if (!outdoor) this.mineLife(t, tick);
    if (heroShot) this.heroLife(t, dt, tick);
    pool.end(camP.x, camP.z);

    P.update(dt);
    P.render();
    this.glows(t, heartPos);
    P.end();

    // ---------------- fades, subtitles, title
    let fade = 1 - sstep(0, 1.6, t);
    for (const c of CUTS) fade = Math.max(fade, 1 - Math.min(1, Math.abs(t - c) / 0.55));
    fade = Math.max(fade, sstep(K.end - 1.6, K.end, t));
    const u = this.core.grade.uniforms;
    u.uFade.value = fade;
    u.uHurt.value = 0;
    u.uDark.value = t >= K.mine && t < K.hero ? 0.12 : 0;
    const line = this.subs.find(([a, b]) => t >= a - 0.1 && t <= b + 0.6);
    if (line) {
      const [a, b, text] = line;
      if (this.sub.textContent !== text) this.sub.textContent = text;
      this.sub.style.opacity = String(Math.min(sstep(a, a + 0.5, t), 1 - sstep(b, b + 0.55, t)));
    } else this.sub.style.opacity = '0';
    const tt = Math.min(sstep(K.title, K.title + 1.6, t), 1 - sstep(K.end - 1.4, K.end - 0.2, t));
    this.titleEl.style.opacity = String(tt);
    this.titleEl.style.transform = `translate(-50%, -50%) scale(${(0.96 + tt * 0.04).toFixed(3)})`;
  }

  private heartPos(t: number): THREE.Vector3 {
    const u = Math.max(0, Math.min(1, (t - K.fall) / (K.impact - K.fall)));
    const e = u * u;
    const a = this.heartFrom;
    const b = this.impact;
    const c = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 40, 0));
    return a
      .clone()
      .multiplyScalar((1 - e) ** 2)
      .add(c.clone().multiplyScalar(2 * (1 - e) * e))
      .add(b.clone().multiplyScalar(e * e));
  }

  private opening(t: number, tick: boolean, heart: THREE.Vector3): void {
    const P = this.particles;
    if (t >= K.fall && t < K.impact) {
      const u = (t - K.fall) / (K.impact - K.fall);
      const r = 26 * (1 - u) + 7 * u;
      this.heart.position.copy(heart);
      this.heart.scale.setScalar(r * (0.95 + Math.sin(t * 30) * 0.05));
      if (tick)
        for (let i = 0; i < 6; i++) {
          P.emit({ x: heart.x, y: heart.y, z: heart.z, spread: 4, up: 2, life: 1.6, size: r * 0.9, sizeEnd: r * 0.2, color: PAL.ember, intensity: 2.2, jitter: r, drag: 0.5 });
          P.emit({ x: heart.x, y: heart.y, z: heart.z, spread: 3, up: 3, life: 2.5, size: r * 1.3, sizeEnd: r * 2.6, color: 0x1a1010, add: false, alpha: 0.5, jitter: r, drag: 0.4 });
        }
      this.pool.add({ x: heart.x, y: heart.y, z: heart.z, color: 0xffa040, intensity: 2500, distance: 400, priority: 9, decay: 1.2 });
    }
    if (t >= K.impact && !this.impactDone) {
      this.impactDone = true;
      const I = this.impact;
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * Math.PI * 2;
        P.emit({ x: I.x, y: I.y + 2, z: I.z, vx: Math.cos(a) * 55, vz: Math.sin(a) * 55, up: 4, life: 2.6, size: 9, sizeEnd: 22, color: 0x140c0c, add: false, alpha: 0.7, drag: 1.4 });
      }
      P.emit({ x: I.x, y: I.y + 4, z: I.z, up: 45, spread: 30, grav: 18, life: 3, size: 1.6, color: PAL.emberLight, intensity: 5, count: 260, jitter: 8, drag: 0.6 });
      P.emit({ x: I.x, y: I.y + 10, z: I.z, life: 0.9, size: 220, sizeEnd: 380, color: PAL.flame, intensity: 2.2, count: 1 });
    }
    if (t >= K.impact) {
      const k = Math.max(0, 1 - (t - K.impact) / 1.4);
      const I = this.impact;
      this.pool.add({ x: I.x, y: I.y + 25, z: I.z + 20, color: 0xffb060, intensity: 60000 * k * k + 2500, distance: 420, priority: 10, decay: 1.4 });
      if (tick) P.emit({ x: I.x, y: I.y + 3, z: I.z, up: 6, spread: 4, grav: -1, life: 3, size: 2.5, sizeEnd: 0.4, color: PAL.ember, intensity: 2.5, count: 3, jitter: 10 });
    }
  }

  private impactDone = false;

  private villageLife(t: number, tick: boolean): void {
    const V = this.village;
    const P = this.particles;
    const f = V.fire;
    const flick = 0.9 + Math.sin(t * 11) * 0.06 + Math.sin(t * 27) * 0.05;
    V.brazier.material.userData.u.uGlow.value = flick;
    this.pool.add({ x: f.x, y: f.y + 2.5, z: f.z + 1, color: 0xff8a2a, intensity: 150 * flick, distance: 55, priority: 8, decay: 1.3 });
    for (const l of V.lanterns) this.pool.add({ x: l.x, y: l.y, z: l.z + 0.6, color: 0xffb060, intensity: 14, distance: 9, priority: 5 });
    if (tick) {
      P.emit({ x: f.x, y: f.y, z: f.z, up: 4, spread: 0.9, grav: -1.5, life: 0.9, size: 1.7, sizeEnd: 0.2, color: PAL.ember, intensity: 2.2, count: 5, jitter: 2.8, drag: 1 });
      P.emit({ x: f.x, y: f.y + 1, z: f.z, up: 7, spread: 1.6, grav: -1, life: 2.6, size: 0.12, color: PAL.emberLight, intensity: 4, count: 3, jitter: 2.2, drag: 0.4 });
      P.emit({ x: f.x, y: f.y + 3, z: f.z, up: 2.5, spread: 0.8, grav: -0.6, life: 4, size: 2.4, sizeEnd: 5, color: 0x120e0e, add: false, alpha: 0.35, count: 1, jitter: 1.5, drag: 0.3 });
      for (const c of V.chimneys) if (Math.random() < 0.25) P.emit({ x: c.x, y: c.y, z: c.z, up: 1.2, spread: 0.3, grav: -0.3, life: 4, size: 0.8, sizeEnd: 2.4, color: 0x14100e, add: false, alpha: 0.4, count: 1, drag: 0.3 });
      // falling ash
      for (let i = 0; i < 3; i++)
        P.emit({ x: (Math.random() - 0.5) * 60, y: 16 + Math.random() * 6, z: (Math.random() - 0.5) * 50 + 8, vx: 0.6, up: -1.2, spread: 0.4, grav: 0.1, life: 12, size: 0.07, color: 0x9a8e84, intensity: 0.5, count: 1, drag: 0.2 });
    }
  }

  private mineLife(t: number, tick: boolean): void {
    const M = this.mine;
    const P = this.particles;
    const lt = t - K.mine;
    for (const w of M.walkers) {
      const go = Math.max(0, lt - w.delay);
      const rig = w.rig;
      if (w.type === 'schattenbrut') {
        rig.root.position.set(w.x + go * w.speed * 1.4, 0, w.z0 + Math.sin(go) * 0.6);
        rig.root.rotation.y = Math.PI / 2;
      } else {
        const lunge = w.type === 'aschling' && w.z0 === 10 ? sstep(7.6, 9.2, lt) * 3.4 : 0;
        rig.root.position.set(w.x + Math.sin(go * 2.1 + w.z0) * 0.12, 0, w.z0 + go * w.speed + lunge);
        rig.root.rotation.y = 0;
      }
      const u = rig.material.userData.u;
      u.uDark.value = w.type === 'schattenbrut' ? 0.45 : 0.78;
      u.uGlow.value = 0.85;
      poseEnemy(rig, {
        type: w.type,
        state: 'chase',
        phase: w.type === 'aschling' && w.z0 === 10 && lt > 7.6 ? 'windup' : 'none',
        phaseT: Math.max(0, lt - 7.6),
        windup: 1.2,
        moving: go > 0,
        stride: go * w.speed,
        time: t,
        hitT: 0,
        dead: false,
        deadT: 0,
        stunned: false,
        spawnT: 0,
        seed: w.z0,
      });
    }
    for (const c of [M.candles[0], M.candles[M.candles.length - 1]]) if (c) this.pool.add({ x: c.x, y: c.y + 0.4, z: c.z, color: 0xffb060, intensity: 5, distance: 7, priority: 4 });
    this.pool.add({ x: 5.5, y: 2, z: 2, color: 0x7a4ac0, intensity: 40, distance: 20, priority: 3, decay: 1 });
    this.pool.add({ x: 5.5, y: 2.8, z: 31, color: 0xa08060, intensity: 34, distance: 16, priority: 3, decay: 1 });
    this.pool.add({ x: 5.5, y: 2.8, z: 19, color: 0x806a58, intensity: 22, distance: 14, priority: 2, decay: 1 });
    if (tick && Math.random() < 0.5) P.emit({ x: 5.5 + (Math.random() - 0.5) * 3, y: 2.6, z: 10 + Math.random() * 20, up: -0.3, spread: 0.2, life: 3, size: 0.05, color: 0x9a8e84, intensity: 0.4, count: 1 });
  }

  private heroLife(t: number, dt: number, tick: boolean): void {
    const h = this.hero;
    const P = this.particles;
    const V = this.village;
    const dirToLift = new THREE.Vector3(V.lift.x - this.heroPos.x, 0, V.lift.z - this.heroPos.z).normalize();
    const walkAngle = Math.atan2(dirToLift.x, dirToLift.z);
    let facing = Math.PI;
    let moving = false;
    if (t >= K.walk - 1) facing = Math.PI + (walkAngle - Math.PI) * sstep(K.walk - 1, K.walk, t);
    if (t >= K.walk) {
      const step = 1.5 * dt;
      this.heroPos.addScaledVector(dirToLift, step);
      this.heroStride += step;
      moving = true;
    }
    h.root.position.copy(this.heroPos);
    h.root.rotation.y = facing;
    poseHero(h, { action: null, p: 0, walk: moving ? 1 : 0, stride: this.heroStride, time: t, hurt: 0, dead: false, deadT: 0, ranged: this.weaver });
    // the soul lantern ignites
    this.lanternGlow = t < K.ignite ? 0.05 : Math.min(1, this.lanternGlow + dt * 3);
    h.material.userData.u.uGlow.value = this.lanternGlow;
    const lp = new THREE.Vector3();
    h.sockets.light.updateWorldMatrix(true, false);
    lp.setFromMatrixPosition(h.sockets.light.matrixWorld);
    if (t >= K.sparks && t < K.ignite && tick) {
      const src = V.fire.clone().add(new THREE.Vector3(0, 0.4, 0));
      for (let i = 0; i < 4; i++) {
        const s = src.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.8, (Math.random() - 0.5) * 1.2));
        const life = 0.55 + Math.random() * 0.3;
        const v = lp.clone().sub(s).divideScalar(life);
        P.emit({ x: s.x, y: s.y, z: s.z, vx: v.x, vy: v.y, vz: v.z, life, size: 0.14, sizeEnd: 0.06, color: PAL.emberLight, intensity: 5, drag: 0, count: 1 });
      }
    }
    if (t >= K.ignite && !this.igniteDone) {
      this.igniteDone = true;
      P.emit({ x: lp.x, y: lp.y, z: lp.z, up: 2.5, spread: 2.5, grav: 3, life: 0.9, size: 0.07, color: PAL.emberLight, intensity: 3, count: 40 });
      P.emit({ x: lp.x, y: lp.y, z: lp.z, life: 0.3, size: 1.6, sizeEnd: 3.2, color: PAL.ember, intensity: 0.6, count: 1 });
    }
    if (t >= K.ignite) {
      const k = this.lanternGlow;
      this.pool.add({ x: lp.x + 0.7, y: lp.y + 1.1, z: lp.z + 0.7, color: 0xffb35c, intensity: 7 * k + Math.max(0, 1 - (t - K.ignite) * 2.5) * 16, distance: 12, priority: 9, decay: 1 });
    }
  }

  private igniteDone = false;

  private glows(t: number, heart: THREE.Vector3): void {
    const g = this.particles.add;
    if (this.heart.visible) {
      const u = (t - K.fall) / (K.impact - K.fall);
      const r = 26 * (1 - u) + 7 * u;
      g.push(heart.x, heart.y, heart.z, r * 7, 2.2, 0.9, 0.3, 1);
      g.push(heart.x, heart.y, heart.z, r * 3, 3, 1.8, 0.8, 1);
    }
    if (t < K.village && t >= K.impact) {
      const I = this.impact;
      const k = Math.max(0, 1 - (t - K.impact) / 2);
      g.push(I.x, I.y + 6, I.z, 90 + 200 * k, 1.6 * (0.4 + k), 0.6 * (0.4 + k), 0.15, 1);
    }
    if (this.village.group.visible) {
      const V = this.village;
      const fl = 0.85 + Math.sin(t * 13) * 0.1;
      g.push(V.fire.x, V.fire.y + 0.6, V.fire.z, 5 * fl, 0.8, 0.32, 0.08, 1);
      for (const w of V.windows) g.push(w.x, w.y, w.z, 1.5 + Math.sin(t * 3 + w.x) * 0.1, 1.2, 0.55, 0.18, 1);
      for (const l of V.lanterns) g.push(l.x, l.y, l.z + 0.2, 1.3, 1.4, 0.7, 0.25, 1);
    }
    if (this.mine.group.visible) {
      for (const c of this.mine.candles) g.push(c.x, c.y, c.z, 0.35 + Math.sin(t * 17 + c.x) * 0.04, 1.3, 0.6, 0.2, 1);
      for (const f of this.mine.flames) g.push(f.x, f.y, f.z, f.s, 1.3, 0.6, 0.22, 1);
    }
    if (this.hero.root.visible && this.lanternGlow > 0.1) {
      const lp = new THREE.Vector3().setFromMatrixPosition(this.hero.sockets.light.matrixWorld);
      g.push(lp.x, lp.y, lp.z, 0.9 * this.lanternGlow, 1.8, 0.9, 0.35, 1);
    }
  }
}
