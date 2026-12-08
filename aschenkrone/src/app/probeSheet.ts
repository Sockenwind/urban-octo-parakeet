import * as THREE from 'three';
import type { Rig } from '../art/kit';
import { buildKerzenmoench } from '../art/models/enemies';
import { buildHero } from '../art/models/hero';
import { buildHeroSculpt } from '../art/models/heroSculpt';
import { buildKerzenmoenchSculpt } from '../art/models/monkSculpt';
import { buildWeaponGeometry } from '../art/models/weapons';
import { floorTextures } from '../art/textures';
import { BASE_BY_ID } from '../data/bases';
import { poseEnemy, poseHero } from '../render/anim';
import { CameraRig } from '../render/cameraRig';
import { RenderCore } from '../render/renderer';

/** One figure in the sheet: which build, from which side, in which pose. */
interface View {
  label: string;
  hero: boolean;
  sculpt: boolean;
  turn: number;
  action: boolean;
}

const ROW = (hero: boolean): View[] => [
  { label: 'alt', hero, sculpt: false, turn: 0, action: false },
  { label: 'neu', hero, sculpt: true, turn: 0, action: false },
  { label: 'neu · seitlich', hero, sculpt: true, turn: Math.PI / 2, action: false },
  { label: 'neu · hinten', hero, sculpt: true, turn: Math.PI, action: false },
  { label: 'neu · Ausholen', hero, sculpt: true, turn: 0.5, action: true },
  { label: 'alt · Ausholen', hero, sculpt: false, turn: 0.5, action: true },
];

/** `&pair=hero|monk`: before and after side by side, seen from the front at eye level; `&turn=` turns both. */
function pairViews(hero: boolean, turn: number, action: boolean): View[] {
  return [
    { label: 'vorher', hero, sculpt: false, turn, action },
    { label: 'nachher', hero, sculpt: true, turn, action },
  ];
}

/**
 * ?scene=gallery&probe=1 – the sculpted probe figures beside the old ones (`npm run shots -- probe`);
 * `&far=1` shows them at the distance of the game camera, `&pair=hero|monk` as a before/after portrait.
 */
export function runProbeSheet(canvas: HTMLCanvasElement, shot: boolean): void {
  const params = new URLSearchParams(location.search);
  const far = params.has('far');
  const pair = params.get('pair');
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

  const cam = new CameraRig(core.camera);
  cam.distance = cam.desired = far ? 17 : 10.5;
  const ui = document.getElementById('ui')!;
  ui.innerHTML = `<div class="gallery-title">Figuren-Probe · alt und neu</div>`;
  const views = pair ? pairViews(pair === 'hero', Number(params.get('turn') ?? 0.35), params.has('action')) : [...ROW(true), ...ROW(false)];
  const spacing = 1.45;
  const items = views.map((v, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const rig = makeRig(v);
    // the camera looks along (-1, -1): a row runs along (1, -1), the hero row stands further back
    const along = (col - 2.5) * spacing;
    const depth = row === 0 ? -1.3 : 1.3;
    const x = pair ? (i - 0.5) * 1.25 : along * Math.SQRT1_2 + depth * Math.SQRT1_2;
    const z = pair ? 0 : -along * Math.SQRT1_2 + depth * Math.SQRT1_2;
    rig.root.position.set(x, 0, z);
    rig.root.rotation.order = 'YXZ';
    rig.root.rotation.y = (pair ? 0 : Math.PI / 4) + v.turn;
    scene.add(rig.root);
    const l = new THREE.PointLight(0xffb070, 9, 6, 1.2);
    if (pair) l.position.set(x + 0.9, 2.6, z + 1.6);
    else l.position.set(x + 1.1, 2.9, z + 1.1);
    scene.add(l);
    const label = document.createElement('div');
    label.className = 'gallery-label';
    label.textContent = v.label;
    ui.appendChild(label);
    return { v, rig, x, z, label };
  });
  cam.snap(0, 0);
  core.resize();
  if (pair) core.camera.position.set(0, 1.75, 4.3);
  core.camera.lookAt(0, pair ? 0.95 : 0.8, 0);
  core.camera.updateMatrixWorld();
  const pt = { x: 0, y: 0, vis: false };
  let t = 0;
  const frame = (dt: number) => {
    t += dt;
    const time = shot ? 0 : t;
    for (const { v, rig, x, z, label } of items) {
      if (v.hero) poseHero(rig, { action: v.action ? 'attack' : null, p: 0.3, walk: 0, stride: 0, time, hurt: 0, dead: false, deadT: 0 });
      else
        poseEnemy(rig, {
          type: 'kerzenmoench',
          state: 'chase',
          phase: v.action ? 'windup' : 'none',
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
      cam.project(x, 0, z, core.width, core.height, pt);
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

function makeRig(v: View): Rig {
  if (!v.hero) return v.sculpt ? buildKerzenmoenchSculpt() : buildKerzenmoench();
  const rig = v.sculpt ? buildHeroSculpt() : buildHero();
  const sword = BASE_BY_ID.kurzschwert;
  rig.sockets.hand.add(new THREE.Mesh(buildWeaponGeometry({ kind: sword.weapon!.kind, tint: sword.tint, rarity: 'common' }), rig.material));
  return rig;
}
