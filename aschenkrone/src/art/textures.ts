import * as THREE from 'three';
import { fbm, fbm2, worley } from './noise';
import { PAL } from './palette';

export const cache = new Map<string, THREE.Texture>();

export function rgb(c: number): [number, number, number] {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}
export const mix3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const sstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: false })!];
}

/** Turn a height field into a tangent-space normal map. */
export function normalFromHeight(hgt: Float32Array, w: number, h: number, strength: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const hl = hgt[y * w + ((x - 1 + w) % w)];
      const hr = hgt[y * w + ((x + 1) % w)];
      const hu = hgt[((y - 1 + h) % h) * w + x];
      const hd = hgt[((y + 1) % h) * w + x];
      let nx = (hl - hr) * strength;
      let ny = (hu - hd) * strength;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      // canvas y grows downwards, texture v grows upwards -> flip green
      img.data[i + 1] = (-ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function finishColor(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function finishData(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export interface SurfaceTextures {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  /** World metres covered by one texture repeat. */
  span: number;
}

/** Mine floor: irregular flagstones with grout, cracks and salt speckles. Covers 4×4 m. */
export function floorTextures(): SurfaceTextures {
  const key = 'floor';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 4 };
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const dark = rgb(PAL.stoneDark);
  const mid = rgb(PAL.stone);
  const light = rgb(PAL.stoneLight);
  const grout = rgb(0x1d1a17);
  const salt = rgb(PAL.salt);
  const dirt = rgb(0x2f2720);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const [f1, f2, id] = worley(u, v, 7, 11);
      const edge = f2 - f1;
      const stone = sstep(0.03, 0.13, edge);
      const n = fbm(u, v, 8, 4, 3);
      const fine = fbm(u, v, 64, 2, 9);
      const crackN = fbm(u, v, 6, 4, 21);
      const crack = 1 - sstep(0.0, 0.012, Math.abs(crackN - 0.5));
      const saltN = fbm(u, v, 32, 3, 33);
      let col = mix3(dark, light, Math.min(1, id * 0.7 + n * 0.5));
      col = mix3(col, mid, 0.35);
      col = mix3(col, dirt, sstep(0.55, 0.8, fbm(u, v, 4, 3, 44)) * 0.6);
      col = mix3(col, salt, sstep(0.7, 0.82, saltN) * 0.55 * stone);
      col = mix3(col, grout, crack * 0.75 * stone);
      col = mix3(grout, col, stone);
      const shade = 0.82 + fine * 0.35;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      hgt[y * S + x] = stone * (0.6 + id * 0.25) + n * 0.25 + fine * 0.12 - crack * 0.35 * stone + sstep(0.0, 0.2, edge) * 0.2;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 3.2));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 4 };
}

/** Settlement ground: trampled ash and gravel with pebbles and salt crust. Covers 6×6 m. */
export function groundTextures(): SurfaceTextures {
  const key = 'ground';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 6 };
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const ash = rgb(0x2b2622);
  const earth = rgb(0x3a2f26);
  const pebble = rgb(0x4f4840);
  const salt = rgb(PAL.salt);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const n = fbm(u, v, 6, 4, 71);
      const fine = fbm(u, v, 48, 2, 72);
      const [f1, f2, id] = worley(u, v, 26, 73);
      const peb = sstep(0.05, 0.12, f2 - f1) * sstep(0.35, 0.36, id) * (1 - sstep(0.2, 0.32, f1));
      const crust = sstep(0.68, 0.8, fbm(u, v, 12, 3, 74));
      let col = mix3(ash, earth, sstep(0.35, 0.7, n));
      col = mix3(col, pebble, peb * 0.85);
      col = mix3(col, salt, crust * 0.3);
      const shade = 0.8 + fine * 0.4;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      hgt[y * S + x] = n * 0.4 + fine * 0.2 + peb * 0.5 + crust * 0.1;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 2.4));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 6 };
}

/** Rock face with horizontal strata and salt veins. Covers 2×2 m. */
export function wallTextures(): SurfaceTextures {
  const key = 'wall';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 2 };
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const dark = rgb(0x221e1b);
  const mid = rgb(PAL.stone);
  const light = rgb(0x575047);
  const salt = rgb(PAL.salt);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const [f1, f2, id] = worley(u, v, 4, 5);
      const block = sstep(0.02, 0.18, f2 - f1);
      const strata = fbm2(u, v, 2, 10, 4, 7);
      const rough = fbm(u, v, 16, 3, 8);
      const veinN = fbm2(u, v, 3, 6, 4, 17);
      const vein = 1 - sstep(0.0, 0.018, Math.abs(veinN - 0.5));
      let col = mix3(dark, light, Math.min(1, strata * 0.8 + id * 0.35));
      col = mix3(col, mid, 0.3);
      col = mix3(dark, col, 0.35 + block * 0.65);
      col = mix3(col, salt, vein * 0.6);
      const shade = 0.75 + rough * 0.45;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      hgt[y * S + x] = block * 0.7 + strata * 0.6 + rough * 0.3 + vein * 0.15;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 4));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 2 };
}

/** Soft radial glow (white, alpha falloff) used for additive sprites. */
export function glowTexture(): THREE.Texture {
  const key = 'glow';
  if (cache.has(key)) return cache.get(key)!;
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  cache.set(key, t);
  return t;
}

/** Thin bright ring with a faint inner wash (additive): elite marks and affix reaches on the floor. */
export function ringTexture(): THREE.Texture {
  const key = 'ring';
  if (cache.has(key)) return cache.get(key)!;
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.84, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.9, 'rgba(255,255,255,1)');
  g.addColorStop(0.95, 'rgba(255,255,255,0.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  cache.set(key, t);
  return t;
}

/** Dark blob for fake shadows under figures. */
export function blobTexture(): THREE.Texture {
  const key = 'blob';
  if (cache.has(key)) return cache.get(key)!;
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  cache.set(key, t);
  return t;
}

/** Irregular splat (alpha mask) for blood / ash / scorch decals. 2×2 atlas of variants. */
export function splatTexture(): THREE.Texture {
  const key = 'splat';
  if (cache.has(key)) return cache.get(key)!;
  const S = 256;
  const H = S / 2;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  for (let q = 0; q < 4; q++) {
    const ox = (q % 2) * H;
    const oy = Math.floor(q / 2) * H;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < H; x++) {
        const u = x / H - 0.5;
        const v = y / H - 0.5;
        const r = Math.hypot(u, v) * 2;
        const a = Math.atan2(v, u);
        const n = fbm((Math.cos(a) + 1) / 2, (Math.sin(a) + 1) / 2, 3, 3, 50 + q);
        const blobs = fbm(x / H, y / H, 4, 3, 60 + q);
        let alpha = 1 - sstep(0.45 + n * 0.45, 0.62 + n * 0.45, r);
        alpha = Math.max(alpha, (1 - sstep(0.62, 0.7, blobs)) * (1 - sstep(0.7, 0.95, r)));
        alpha *= 0.65 + fbm(x / H, y / H, 8, 2, 70 + q) * 0.5;
        const i = ((oy + y) * S + ox + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.max(0, Math.min(255, alpha * 255));
      }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  cache.set(key, t);
  return t;
}
