import * as THREE from 'three';
import type { Rig } from '../art/kit';
import { buildFigure, buildHero } from '../art/figures';
import { buildPrismGeometry } from '../art/models/shields';
import { buildWeaponGeometry } from '../art/models/weapons';
import { floorTextures } from '../art/textures';
import { BASE_BY_ID } from '../data/bases';
import { ENEMIES, type EnemyTypeId } from '../data/enemies';
import type { NpcId } from '../data/hub';
import { T } from '../i18n/de';
import { buildEnemyRig } from '../render/actorViews';
import { poseEnemy, poseHero } from '../render/anim';
import { CameraRig } from '../render/cameraRig';
import { RenderCore } from '../render/renderer';

/** A figure by id: `hero`, an enemy type or a settlement figure. */
function makeFigure(id: string): { rig: Rig; label: string } {
  if (id === 'hero') {
    const rig = buildHero();
    const sword = BASE_BY_ID.kurzschwert;
    rig.sockets.hand.add(new THREE.Mesh(buildWeaponGeometry({ kind: sword.weapon!.kind, tint: sword.tint, rarity: 'common' }), rig.material));
    return { rig, label: 'Held' };
  }
  if (id === 'weberin') {
    const rig = buildHero(null, 'weberin');
    const rod = BASE_BY_ID.weidenrute;
    rig.sockets.hand.add(new THREE.Mesh(buildWeaponGeometry({ kind: rod.weapon!.kind, tint: rod.tint, rarity: 'common' }), rig.material));
    const prism = BASE_BY_ID.salzprisma;
    rig.sockets.shield.add(new THREE.Mesh(buildPrismGeometry({ tint: prism.tint, rarity: 'common' }), rig.material));
    return { rig, label: T.classes.weberin.name };
  }
  if (id in ENEMIES) {
    const rig = buildEnemyRig(id as EnemyTypeId);
    rig.root.scale.setScalar(rig.root.userData.baseScale ?? 1);
    return { rig, label: T.enemies[id as EnemyTypeId] };
  }
  return { rig: buildFigure(id as NpcId), label: T.npcs[id as NpcId].name };
}

/**
 * ?scene=gallery&portrait=hero,aschling,… – figures side by side at eye level, seen from the front
 * (`&turn=` turns them, `&action=1` shows the wind-up). For close review and before/after pictures.
 */
export function runPortraitSheet(canvas: HTMLCanvasElement, ids: string[], shot: boolean): void {
  const params = new URLSearchParams(location.search);
  const turn = Number(params.get('turn') ?? 0.35);
  const action = params.has('action');
  const core = new RenderCore(canvas, 'high', { preserve: shot });
  const scene = core.scene;
  scene.fog = null;
  scene.add(new THREE.HemisphereLight(0x6a6090, 0x141010, 2.2));
  const key = new THREE.DirectionalLight(0xffd8a8, 1.1);
  key.position.set(8, 14, 10);
  scene.add(key);
  const ft = floorTextures();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughness: 0.92, color: 0xb0a898 }));
  floor.rotation.x = -Math.PI / 2;
  ft.map.repeat.set(15, 15);
  ft.normalMap.repeat.set(15, 15);
  scene.add(floor);
  const ui = document.getElementById('ui')!;
  ui.innerHTML = '';

  const figs = ids.map((id) => ({ id, ...makeFigure(id) }));
  // widths from the rest pose, then a row centred on x = 0
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const widths = figs.map((f) => {
    f.rig.root.updateMatrixWorld(true);
    box.setFromObject(f.rig.root).getSize(size);
    return { w: Math.max(0.8, Math.max(size.x, size.z) * 0.85), h: size.y };
  });
  const gap = 0.3;
  const total = widths.reduce((s, w) => s + w.w, 0) + gap * (figs.length - 1);
  const tall = Math.max(...widths.map((w) => w.h));
  let x = -total / 2;
  const pose = (f: (typeof figs)[number], time: number) => {
    if (f.id === 'hero' || f.id === 'weberin') poseHero(f.rig, { action: action ? 'attack' : null, p: 0.3, walk: 0, stride: 0, time, hurt: 0, dead: false, deadT: 0, ranged: f.id === 'weberin' });
    else if (f.id in ENEMIES)
      poseEnemy(f.rig, {
        type: f.id as EnemyTypeId,
        state: 'chase',
        phase: action ? 'windup' : 'none',
        phaseT: 1,
        windup: 1,
        moving: false,
        stride: 0,
        time,
        hitT: 0,
        dead: false,
        deadT: 0,
        stunned: false,
        spawnT: 0,
        seed: 0,
      });
  };
  const items = figs.map((f, i) => {
    const cx = x + widths[i].w / 2;
    x += widths[i].w + gap;
    f.rig.root.position.set(cx, 0, 0);
    f.rig.root.rotation.order = 'YXZ';
    f.rig.root.rotation.y = turn;
    scene.add(f.rig.root);
    const l = new THREE.PointLight(0xffb070, 9 * Math.max(1, widths[i].h / 2), 6 * Math.max(1, widths[i].h / 2), 1.2);
    l.position.set(cx + 0.9, Math.max(2.6, widths[i].h * 1.3), 1.6);
    scene.add(l);
    const label = document.createElement('div');
    label.className = 'gallery-label';
    label.textContent = f.label;
    ui.appendChild(label);
    return { f, cx, label };
  });
  // frame the row: wide enough for all figures, tall enough for the tallest
  const cam = new CameraRig(core.camera);
  cam.snap(0, 0);
  core.resize();
  const fov = THREE.MathUtils.degToRad(core.camera.fov);
  const fit = Math.max(tall / 0.78, total / 0.9 / core.camera.aspect) / 2 / Math.tan(fov / 2);
  const dist = Math.max(3.2, fit + 0.4);
  core.camera.position.set(0, tall * 0.62 + dist * 0.12, dist);
  core.camera.lookAt(0, tall * 0.48, 0);
  core.camera.updateMatrixWorld();
  const pt = { x: 0, y: 0, vis: false };
  let t = 0;
  const frame = (dt: number) => {
    t += dt;
    const time = shot ? 0 : t;
    for (const { f, cx, label } of items) {
      pose(f, time);
      cam.project(cx, 0, 0, core.width, core.height, pt);
      label.style.left = `${pt.x}px`;
      label.style.top = `${pt.y + 8}px`;
    }
    core.render(t);
  };
  if (shot) {
    frame(0.016);
    frame(0.016);
    (window as unknown as { __shotReady: boolean }).__shotReady = true;
    return;
  }
  let last = performance.now();
  const loop = (now: number) => {
    frame(Math.min(0.05, (now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.addEventListener('resize', () => core.resize());
}
