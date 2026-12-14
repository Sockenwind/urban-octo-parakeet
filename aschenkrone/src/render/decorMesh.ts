import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { placed } from '../art/kit';
import {
  barrelGeometry,
  beamGeometry,
  bonesGeometry,
  candleLayout,
  candlesGeometry,
  crateGeometry,
  crystalGeometry,
  railGeometry,
  rubbleGeometry,
  staticDecorMaterial,
} from '../art/models/props';
import {
  LAMP_FLAME,
  altarFlames,
  altarGeometry,
  beamFallenGeometry,
  bedrollGeometry,
  boulderGeometry,
  cartGeometry,
  chalkGeometry,
  crystalBigGeometry,
  firepitGeometry,
  lampGeometry,
  oreGeometry,
  pillarFootGeometry,
  skullsGeometry,
  stackGeometry,
  veinGeometry,
  type FlameSpot,
} from '../art/models/roomProps';
import {
  WAX_FLAME,
  candelabrumFlames,
  candelabrumGeometry,
  columnGeometry,
  pewGeometry,
  sarcophagusGeometry,
  shardsGeometry,
  statueGeometry,
  waxPoolGeometry,
  windowGeometry,
} from '../art/models/cathedralProps';
import {
  ashFigureGeometry,
  ashHeapGeometry,
  basaltGeometry,
  emberPoolGeometry,
  fallenBearerGeometry,
  obsidianGeometry,
  slagRockGeometry,
  sunShardGeometry,
} from '../art/models/coreProps';
import { ZONES, floorDef } from '../data/floors';
import type { FloorLayout } from '../world/dungeonGen';
import type { LightRequest } from './lightPool';

export interface DecorMesh {
  /** All furnishings of a floor merged into one mesh (one draw call). */
  mesh: THREE.Mesh | null;
  /** Small flames for glow sprites. */
  flames: FlameSpot[];
  /** Static room lights (priority 1). */
  lights: LightRequest[];
  /** Open glut in the core (pools, sun shards): sparks rise from there. */
  vents: { x: number; z: number; r: number }[];
}

export function buildDecorMesh(L: FloorLayout): DecorMesh {
  const flames: FlameSpot[] = [];
  const lights: LightRequest[] = [];
  const vents: DecorMesh['vents'] = [];
  const parts: THREE.BufferGeometry[] = [];
  const rotPt = (lx: number, lz: number, rot: number, s: number) => ({ x: (lx * Math.cos(rot) + lz * Math.sin(rot)) * s, z: (-lx * Math.sin(rot) + lz * Math.cos(rot)) * s });
  const flame = (d: { x: number; y: number; rot: number; s: number }, f: FlameSpot) => {
    const p = rotPt(f.x, f.z, d.rot, d.s);
    flames.push({ x: d.x + p.x, y: f.y * d.s, z: d.y + p.z, s: f.s });
    return p;
  };
  const light = (x: number, y: number, z: number, color: number, intensity: number, distance: number) =>
    lights.push({ x, y, z, color, intensity, distance, priority: 1 });
  for (const d of L.decor) {
    let g: THREE.BufferGeometry;
    switch (d.kind) {
      case 'beam':
        g = beamGeometry(d.v);
        if (d.v === 1) flame(d, { x: 0.45, y: 1.85, z: 0.27, s: 0.7 });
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
        for (const c of candleLayout(d.v)) flame(d, { x: c.x, y: c.h + 0.05, z: c.z, s: 0.35 });
        break;
      case 'rubble':
        g = rubbleGeometry(d.v);
        break;
      case 'stack':
        g = stackGeometry(d.v);
        break;
      case 'altar': {
        g = altarGeometry();
        for (const f of altarFlames()) flame(d, f);
        const p = rotPt(0, 0.5, d.rot, 1);
        light(d.x + p.x, 1.5, d.y + p.z, 0xffb060, 5, 5);
        break;
      }
      case 'firepit':
        g = firepitGeometry();
        flames.push({ x: d.x, y: 0.12, z: d.y, s: 0.8 });
        light(d.x, 0.6, d.y, 0xff6a2a, 4, 4.5);
        break;
      case 'bedroll':
        g = bedrollGeometry(d.v);
        break;
      case 'lamp': {
        g = lampGeometry();
        const p = flame(d, LAMP_FLAME);
        light(d.x + p.x, 1.8, d.y + p.z, 0xffa050, 4, 4.5);
        break;
      }
      case 'cart':
        g = cartGeometry(d.v);
        break;
      case 'ore':
        g = oreGeometry(d.v);
        break;
      case 'skulls':
        g = skullsGeometry(d.v);
        break;
      case 'crystalBig':
        g = crystalBigGeometry(d.v);
        light(d.x, 1.3, d.y, 0xd8cce6, 3, 4.5);
        break;
      case 'boulder':
        g = boulderGeometry(d.v);
        break;
      case 'beamFallen':
        g = beamFallenGeometry();
        break;
      case 'chalk':
        g = chalkGeometry(d.v);
        break;
      case 'vein':
        g = veinGeometry(d.v);
        break;
      case 'pew':
        g = pewGeometry(d.v);
        break;
      case 'sarcophagus':
        g = sarcophagusGeometry(d.v);
        break;
      case 'statue':
        g = statueGeometry(d.v);
        break;
      case 'window':
        g = windowGeometry(d.v);
        break;
      case 'candelabrum':
        g = candelabrumGeometry();
        for (const f of candelabrumFlames()) flame(d, f);
        light(d.x, 2.1, d.y, 0xffc070, 4, 5);
        break;
      case 'waxPool':
        g = waxPoolGeometry(d.v);
        if (d.v === 2) flame(d, WAX_FLAME);
        break;
      case 'shards':
        g = shardsGeometry(d.v);
        break;
      case 'obsidian':
        g = obsidianGeometry(d.v);
        break;
      case 'basalt':
        g = basaltGeometry(d.v);
        break;
      case 'emberPool':
        g = emberPoolGeometry(d.v);
        vents.push({ x: d.x, z: d.y, r: (d.v === 0 ? 0.3 : 0.55) * d.s });
        if (d.v >= 1) light(d.x, 1.4, d.y, 0xff5a20, 4, 4);
        break;
      case 'slagRock':
        g = slagRockGeometry(d.v);
        break;
      case 'ashHeap':
        g = ashHeapGeometry(d.v);
        break;
      case 'ashFigure':
        g = ashFigureGeometry(d.v);
        break;
      case 'fallenBearer':
        g = fallenBearerGeometry(d.v);
        break;
      case 'sunShard':
        g = sunShardGeometry(d.v);
        vents.push({ x: d.x, z: d.y, r: 0.5 });
        light(d.x, 2.6, d.y, 0xff9040, 4, 5.5);
        break;
    }
    parts.push(placed(g, d.x, 0, d.y, d.rot, d.s));
  }
  // the cathedral's nave columns are drawn whole here; the mine's pillars are wall blocks with a foot
  const cathedral = L.index > 0 && ZONES[floorDef(L.index).zone].style === 'cathedral';
  for (const p of L.pillars) parts.push(placed(cathedral ? columnGeometry() : pillarFootGeometry(), p.x, 0, p.y, 0, 1));
  if (!parts.length) return { mesh: null, flames, lights, vents };
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, staticDecorMaterial());
  mesh.name = 'decor';
  return { mesh, flames, lights, vents };
}
