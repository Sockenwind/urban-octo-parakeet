import * as THREE from 'three';
import { floorTextures } from '../art/textures';
import type { EnemyTypeId } from '../data/enemies';
import { T } from '../i18n/de';
import { buildEnemyRig } from '../render/actorViews';
import { poseEnemy } from '../render/anim';
import { CameraRig } from '../render/cameraRig';
import { RenderCore } from '../render/renderer';

/** The views of one figure: model turn (relative to facing the camera) and attack pose. */
const VIEWS: { label: string; turn: number; windup: boolean; move?: string }[] = [
  { label: 'vorn', turn: 0, windup: false },
  { label: 'seitlich', turn: Math.PI / 2, windup: false },
  { label: 'hinten', turn: Math.PI, windup: false },
  { label: 'Ausholen', turn: 0.5, windup: true },
  { label: 'Stampfen', turn: 0.3, windup: true, move: 'stomp' },
];

/**
 * ?scene=gallery&model=<enemy type> – one figure large, from the game camera, turned four ways and in its
 * wind-up (art review of a single model; `npm run shots -- model-grubenvogt`).
 */
export function runModelSheet(canvas: HTMLCanvasElement, type: EnemyTypeId, shot: boolean): void {
  const core = new RenderCore(canvas, 'high', { preserve: shot });
  const scene = core.scene;
  scene.fog = null;
  const probe = buildEnemyRig(type);
  const h = probe.height * (probe.root.userData.baseScale ?? 1);
  const views = type === 'grubenvogt' ? VIEWS : VIEWS.slice(0, 4);
  const spacing = Math.max(1.8, h * 1.3);
  const cam = new CameraRig(core.camera);
  cam.distance = cam.desired = Math.max(7, h * 5.4);
  scene.add(new THREE.HemisphereLight(0x6a6090, 0x141010, 2.4));
  const key = new THREE.DirectionalLight(0xffd8a8, 1.1);
  key.position.set(8, 14, 10);
  scene.add(key);
  const ft = floorTextures();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughness: 0.92, color: 0xb0a898 }));
  floor.rotation.x = -Math.PI / 2;
  ft.map.repeat.set(15, 15);
  ft.normalMap.repeat.set(15, 15);
  scene.add(floor);

  // the camera looks along (-1, -1) in x/z: "facing the camera" is a turn of π/4, the screen row runs along (1, -1)
  const ui = document.getElementById('ui')!;
  ui.innerHTML = `<div class="gallery-title">${T.title} · ${T.enemies[type]}</div>`;
  const items = views.map((v, i) => {
    const rig = i === 0 ? probe : buildEnemyRig(type);
    rig.root.scale.setScalar(rig.root.userData.baseScale ?? 1);
    const along = (i - (views.length - 1) / 2) * spacing;
    const x = along * Math.SQRT1_2;
    const z = -along * Math.SQRT1_2;
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = Math.PI / 4 + v.turn;
    scene.add(rig.root);
    const l = new THREE.PointLight(0xffb070, 5 + h * 3, h * 5, 1.2);
    l.position.set(x + 1.2, h * 1.6, z + 1.2);
    scene.add(l);
    const label = document.createElement('div');
    label.className = 'gallery-label';
    label.textContent = v.label;
    ui.appendChild(label);
    return { v, rig, x, z, label };
  });
  cam.snap(0, 0);
  core.resize();
  // aim at the figures' middle instead of the ground
  core.camera.lookAt(0, h * 0.45, 0);
  core.camera.updateMatrixWorld();
  const pt = { x: 0, y: 0, vis: false };
  let t = 0;
  const frame = (dt: number) => {
    t += dt;
    items.forEach(({ v, rig, x, z, label }, i) => {
      poseEnemy(rig, {
        type,
        state: 'chase',
        phase: v.windup ? 'windup' : 'none',
        phaseT: 1,
        windup: 1,
        moving: false,
        stride: 0,
        time: shot ? 0 : t,
        hitT: 0,
        dead: false,
        deadT: 0,
        stunned: false,
        spawnT: 0,
        seed: i,
        bossMove: v.move,
      });
      cam.project(x, 0, z, core.width, core.height, pt);
      label.style.left = `${pt.x}px`;
      label.style.top = `${pt.y + 8}px`;
    });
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
