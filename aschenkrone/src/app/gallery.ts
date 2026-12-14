import * as THREE from 'three';
import type { AppConfig } from '../core/config';
import type { Rig } from '../art/kit';
import { buildHero } from '../art/figures';
import { buildWeaponGeometry } from '../art/models/weapons';
import {
  barrelGeometry,
  beamGeometry,
  bonesGeometry,
  buildBrazier,
  buildChest,
  buildLift,
  candlesGeometry,
  crateGeometry,
  crystalGeometry,
  railGeometry,
  rubbleGeometry,
  staticDecorMaterial,
} from '../art/models/props';
import { floorTextures } from '../art/textures';
import { BASE_BY_ID } from '../data/bases';
import { ENEMIES, type EnemyTypeId } from '../data/enemies';
import type { WeaponKind } from '../items/types';
import { buildEnemyRig } from '../render/actorViews';
import { ashFigureGeometry, ashHeapGeometry, basaltGeometry, emberPoolGeometry, fallenBearerGeometry, obsidianGeometry, slagRockGeometry, sunShardGeometry } from '../art/models/coreProps';
import { candelabrumGeometry, columnGeometry, pewGeometry, sarcophagusGeometry, shardsGeometry, statueGeometry, waxPoolGeometry, windowGeometry } from '../art/models/cathedralProps';
import { poseEnemy, poseHero } from '../render/anim';
import { CameraRig } from '../render/cameraRig';
import { RenderCore } from '../render/renderer';
import { T } from '../i18n/de';
import { buildIconSheet } from '../ui/iconSheet';
import { runModelSheet } from './modelSheet';
import { runPortraitSheet } from './portraitSheet';

interface Exhibit {
  obj: THREE.Object3D;
  label: string;
  x: number;
  z: number;
  h: number;
  rig?: Rig;
  kind: 'hero' | 'enemy' | 'prop';
  type?: string;
}

/** ?scene=gallery – every model side by side for art review. */
export function runGallery(cfg: AppConfig, canvas: HTMLCanvasElement): void {
  const params = new URLSearchParams(location.search);
  if (params.has('weapons')) return runWeaponSheet(canvas);
  const shot = !!cfg.shot || params.has('still');
  const portrait = params.get('portrait');
  if (portrait) return runPortraitSheet(canvas, portrait.split(','), shot);
  const model = params.get('model');
  if (model && model in ENEMIES) return runModelSheet(canvas, model as EnemyTypeId, shot);
  const core = new RenderCore(canvas, 'high', { preserve: shot });
  const scene = core.scene;
  scene.fog = null;
  const cam = new CameraRig(core.camera);
  cam.distance = cam.desired = 17;
  scene.add(new THREE.HemisphereLight(0x6a6090, 0x141010, 4));
  const key = new THREE.DirectionalLight(0xffd8a8, 1.6);
  key.position.set(8, 14, 10);
  scene.add(key);
  const ft = floorTextures();
  const floorMat = new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughness: 0.92, color: 0xb0a898 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  ft.map.repeat.set(10, 10);
  ft.normalMap.repeat.set(10, 10);
  scene.add(floor);

  const ex: Exhibit[] = [];
  // rows run along the screen's horizontal axis (world x - z)
  const place = (o: THREE.Object3D, col: number, row: number, label: string, h: number, kind: Exhibit['kind'], rig?: Rig, type?: string) => {
    const spacing = row === 3 ? 1.55 : 2.7;
    const along = (col - (row === 3 ? 3.5 : 1.5)) * spacing;
    const depth = (row - 1.5) * 3.0;
    const x = along * Math.SQRT1_2 + depth * Math.SQRT1_2;
    const z = -along * Math.SQRT1_2 + depth * Math.SQRT1_2;
    o.position.set(x, 0, z);
    scene.add(o);
    ex.push({ obj: o, label, x, z, h, rig, kind, type });
  };

  // one-handed weapons with the three kinds of shield; the two-handed hammer leaves the arm bare
  const weapons: [WeaponKind, string, 'common' | 'magic' | 'rare' | 'unique', string | null][] = [
    ['shortsword', 'kurzschwert', 'common', 'holzschild'],
    ['axe', 'axt', 'magic', 'grubenschild'],
    ['mace', 'streitkolben', 'rare', 'eisenschild'],
    ['hammer', 'zweihandhammer', 'unique', null],
  ];
  weapons.forEach(([kind, base, rarity, sh], i) => {
    const sb = sh ? BASE_BY_ID[sh] : null;
    const rig = buildHero(sb?.shield ? { kind: sb.shield.kind, tint: sb.tint, rarity } : null);
    rig.root.rotation.order = 'YXZ';
    const w = new THREE.Mesh(buildWeaponGeometry({ kind, tint: BASE_BY_ID[base].tint, rarity }), rig.material);
    w.rotation.x = Math.PI / 2 - 0.75;
    rig.sockets.hand.add(w);
    place(rig.root, i, 0, `${T.bases[base as keyof typeof T.bases]}`, 2.1, 'hero', rig);
  });
  // ?act=2: the sunken cathedral's enemies, boss and furnishings; ?act=3: the core's
  const act2 = params.get('act') === '2';
  const act3 = params.get('act') === '3';
  const foes: EnemyTypeId[] = act3
    ? ['gefallener', 'leerenwandler', 'sonnenrest', 'schattenbrut']
    : act2
      ? ['wachsgeweihter', 'glasengel', 'glockentraeger', 'kerzenmoench']
      : ['aschling', 'salzgraeber', 'kerzenmoench', 'schattenbrut'];
  foes.forEach((t, i) => {
    const rig = buildEnemyRig(t);
    rig.root.scale.setScalar(rig.root.userData.baseScale ?? 1);
    place(rig.root, i, 1, T.enemies[t], rig.height + 0.2, 'enemy', rig, t);
  });
  {
    const boss: EnemyTypeId = act3 ? 'erloschener' : act2 ? 'wachsheilige' : 'grubenvogt';
    const rig = buildEnemyRig(boss);
    place(rig.root, -0.2, 2.1, T.enemies[boss], 3.7, 'enemy', rig, boss);
    const br = buildBrazier();
    br.material.userData.u.uGlow.value = 1;
    place(br.root, 1.2, 2, 'Glutschale', 1.5, 'prop', br);
    const ch = buildChest();
    place(ch.root, 2.2, 2, 'Truhe', 1, 'prop', ch);
    const lf = buildLift();
    place(lf.root, 3.4, 2.1, 'Förderkorb', 3.5, 'prop', lf);
  }
  const decorMat = staticDecorMaterial();
  const decor: [THREE.BufferGeometry, string][] = act3
    ? [
        [obsidianGeometry(1), 'Obsidian'],
        [basaltGeometry(0), 'Basalt'],
        [emberPoolGeometry(1), 'Glutsee'],
        [slagRockGeometry(2), 'Schlacke'],
        [ashFigureGeometry(0), 'Aschengestalt'],
        [fallenBearerGeometry(2), 'Gefallener Träger'],
        [sunShardGeometry(0), 'Sonnensplitter'],
        [ashHeapGeometry(1), 'Asche'],
      ]
    : act2
    ? [
        [columnGeometry(), 'Säule'],
        [pewGeometry(3), 'Bank'],
        [sarcophagusGeometry(0), 'Sarkophag'],
        [statueGeometry(0), 'Heiligenfigur'],
        [windowGeometry(0), 'Buntglas'],
        [candelabrumGeometry(), 'Kandelaber'],
        [waxPoolGeometry(2), 'Wachs'],
        [shardsGeometry(1), 'Scherben'],
      ]
    : [
        [beamGeometry(1), 'Stützbalken'],
        [crystalGeometry(1), 'Salzkristalle'],
        [barrelGeometry(), 'Fass'],
        [crateGeometry(), 'Kiste'],
        [railGeometry(), 'Schienen'],
        [bonesGeometry(0), 'Knochen'],
        [candlesGeometry(3), 'Kerzen'],
        [rubbleGeometry(1), 'Geröll'],
      ];
  decor.forEach(([geo, label], i) => place(new THREE.Mesh(geo, decorMat), i, 3, label, i === 0 ? (act3 ? 1.6 : 3.3) : act2 && i === 4 ? 3 : act3 && i === 6 ? 2.6 : 1.1, 'prop'));

  // warm point lights over the rows
  for (let i = 0; i < 4; i++) {
    const l = new THREE.PointLight(0xffb070, 22, 14, 1.2);
    l.position.set(-4 + i * 2.8, 6, 4 - i * 2.8);
    scene.add(l);
  }

  const ui = document.getElementById('ui')!;
  ui.innerHTML = `<div class="gallery-title">${T.title} · Galerie</div>`;
  const labels = ex.map((e) => {
    const d = document.createElement('div');
    d.className = 'gallery-label';
    d.textContent = e.label;
    ui.appendChild(d);
    return d;
  });
  ui.appendChild(buildIconSheet());

  cam.snap(0.6, 0.6);
  core.resize();
  const pt = { x: 0, y: 0, vis: false };
  let t = 0;
  const frame = (dt: number) => {
    t += dt;
    ex.forEach((e, i) => {
      const rot = shot ? Math.PI / 4 - 0.5 : Math.PI / 4 + Math.sin(t * 0.4 + i) * 0.9;
      e.obj.rotation.y = rot;
      if (e.kind === 'hero' && e.rig) poseHero(e.rig, { action: null, p: 0, walk: 0, stride: 0, time: t, hurt: 0, dead: false, deadT: 0 });
      if (e.kind === 'enemy' && e.rig)
        poseEnemy(e.rig, {
          type: e.type as never,
          state: 'chase',
          phase: 'none',
          phaseT: 0,
          windup: 1,
          moving: false,
          stride: 0,
          time: t,
          hitT: 0,
          dead: false,
          deadT: 0,
          stunned: false,
          spawnT: 0,
          seed: i,
        });
      cam.project(e.x, 0, e.z, core.width, core.height, pt);
      labels[i].style.left = `${pt.x}px`;
      labels[i].style.top = `${pt.y + 8}px`;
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

/** ?scene=gallery&weapons=1 – every weapon in profile: idle, wind-up and hit frame. */
function runWeaponSheet(canvas: HTMLCanvasElement): void {
  const side = new URLSearchParams(location.search).has('side');
  const core = new RenderCore(canvas, 'high', { preserve: true });
  const scene = core.scene;
  scene.fog = null;
  const cam = new CameraRig(core.camera);
  cam.distance = cam.desired = 15;
  scene.add(new THREE.HemisphereLight(0x8a80b0, 0x201818, 3.5));
  const key = new THREE.DirectionalLight(0xffe0c0, 2.4);
  key.position.set(6, 10, 8);
  scene.add(key);
  const ft = floorTextures();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: ft.map, roughness: 0.95, color: 0x8a8070 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const kinds: [WeaponKind, string][] = [
    ['shortsword', 'kurzschwert'],
    ['axe', 'axt'],
    ['mace', 'streitkolben'],
    ['hammer', 'zweihandhammer'],
  ];
  const phases: [string, number][] = [
    ['Stand', -1],
    ['Ausholen', 0.3],
    ['Treffer', 0.47],
  ];
  const ui = document.getElementById('ui')!;
  ui.innerHTML = `<div class="gallery-title">${T.title} · Waffenhaltung</div>`;
  const pt = { x: 0, y: 0, vis: false };
  const items: { rig: Rig; p: number; label: HTMLDivElement; x: number; z: number }[] = [];
  kinds.forEach(([kind, base], col) => {
    phases.forEach(([name, p], row) => {
      const rig = buildHero(kind === 'hammer' ? null : undefined);
      rig.root.rotation.order = 'YXZ';
      const w = new THREE.Mesh(buildWeaponGeometry({ kind, tint: BASE_BY_ID[base].tint, rarity: 'rare' }), rig.material);
      w.rotation.x = Math.PI / 2 - 0.75;
      rig.sockets.hand.add(w);
      const along = (col - 1.5) * 3.2;
      const depth = (row - 1) * 3.4;
      let x = along * Math.SQRT1_2 + depth * Math.SQRT1_2;
      let z = -along * Math.SQRT1_2 + depth * Math.SQRT1_2;
      if (side) {
        // eye-level line-up along x
        x = (col * 3 + row - 5.5) * 1.75;
        z = 0;
      }
      rig.root.position.set(x, 0, z);
      // profile view: the knight faces screen-right
      rig.root.rotation.y = side ? Math.PI / 2 : (3 * Math.PI) / 4;
      scene.add(rig.root);
      poseHero(rig, { action: p < 0 ? null : 'attack', p: Math.max(0, p), walk: 0, stride: 0, time: 0, hurt: 0, dead: false, deadT: 0 });
      const label = document.createElement('div');
      label.className = 'gallery-label';
      label.textContent = `${T.bases[base as keyof typeof T.bases]} · ${name}`;
      ui.appendChild(label);
      items.push({ rig, p, label, x, z });
    });
  });
  cam.snap(0, 0);
  core.resize();
  if (side) {
    // ?col=0..3 zooms onto one weapon's three poses
    const col = new URLSearchParams(location.search).get('col');
    const fx = col === null ? 0 : (Number(col) * 3 + 1 - 5.5) * 1.75;
    const d = col === null ? 17 : 6.2;
    core.camera.position.set(fx, 1.5, d);
    core.camera.lookAt(fx, 1.05, 0);
    core.camera.updateMatrixWorld();
  }
  for (const it of items) {
    cam.project(it.x, 0, it.z, core.width, core.height, pt);
    if (side) it.label.style.fontSize = '10px';
    it.label.style.left = `${pt.x}px`;
    it.label.style.top = `${pt.y + 6}px`;
  }
  core.render(0);
  core.render(0.016);
  (window as unknown as { __shotReady: boolean }).__shotReady = true;
}
