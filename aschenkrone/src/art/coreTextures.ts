import type * as THREE from 'three';
import { fbm, fbm2, worley } from './noise';
import { PAL } from './palette';
import { cache, finishColor, finishData, makeCanvas, mix3, normalFromHeight, rgb, sstep, type SurfaceTextures } from './textures';

// Surfaces of the core (act 3): nothing down here was cut or laid. The floor is cooled slag broken into
// plates, and in some seams the glut still glows; the walls are black volcanic glass.

export interface GlowSurface extends SurfaceTextures {
  /** Where the surface glows by itself (sRGB colour, multiplied by the material's emissive intensity). */
  emissiveMap: THREE.Texture;
}

/** Slag floor: plates of cooled crust with fine cracks and ash in the hollows; some seams still glow. Covers 4×4 m. */
export function slagTextures(): GlowSurface {
  const key = 'slag';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, emissiveMap: cache.get(key + 'E')!, span: 4 };
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [ce, ctxE] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const imgE = ctxE.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const slag = rgb(PAL.slag);
  const slagLight = rgb(PAL.slagLight);
  const ash = rgb(PAL.ash);
  const seam = rgb(0x160c0a);
  const deep = rgb(PAL.emberDeep);
  const hot = rgb(PAL.ember);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const [f1, f2, id] = worley(u, v, 6, 201);
      const edge = f2 - f1;
      const plate = sstep(0.02, 0.1, edge);
      const [g1, g2] = worley(u, v, 17, 202);
      const crack = (1 - sstep(0.0, 0.03, g2 - g1)) * sstep(0.45, 0.6, fbm(u, v, 5, 2, 207));
      const n = fbm(u, v, 8, 4, 203);
      const fine = fbm(u, v, 64, 2, 204);
      const dust = sstep(0.55, 0.78, fbm(u, v, 5, 3, 205));
      // only part of the floor is still hot underneath
      const heat = sstep(0.58, 0.76, fbm(u, v, 3, 3, 206));
      let col = mix3(slag, slagLight, Math.min(1, id * 0.55 + n * 0.45));
      col = mix3(col, ash, dust * 0.5 * plate);
      col = mix3(col, seam, crack * 0.7 * plate);
      col = mix3(seam, col, plate);
      const shade = 0.8 + fine * 0.4;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      // plates bulge a little towards their middle, seams and cracks sink in
      hgt[y * S + x] = plate * (0.55 + id * 0.2) + sstep(0.0, 0.2, edge) * 0.25 + n * 0.25 + fine * 0.1 - crack * 0.3;
      const core = 1 - sstep(0.0, 0.035, edge);
      const glow = Math.min(1, ((1 - plate) * (0.35 + core * 0.65) + crack * 0.3) * heat * (1 - dust * 0.7));
      const e = mix3(deep, hot, core * heat);
      imgE.data[i] = e[0] * glow;
      imgE.data[i + 1] = e[1] * glow;
      imgE.data[i + 2] = e[2] * glow;
      imgE.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  ctxE.putImageData(imgE, 0, 0);
  const map = finishColor(c);
  const emissiveMap = finishColor(ce);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 3.0));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  cache.set(key + 'E', emissiveMap);
  return { map, normalMap, emissiveMap, span: 4 };
}

const hash = (a: number, b: number, seed: number) => {
  let h = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Obsidian wall: black glass broken into flat, tilted facets with sharp edges that catch the light, faint flow
 * bands frozen into it and a dull red glint here and there. Covers 2×2 m.
 */
export function obsidianTextures(): SurfaceTextures {
  const key = 'obsidian';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 2 };
  const S = 256;
  const C = 5;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const glass = rgb(PAL.obsidian);
  const sheen = rgb(PAL.obsidianSheen);
  const rust = rgb(0x3a1c1a);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const gx = u * C;
      const gy = v * C;
      const xi = Math.floor(gx);
      const yi = Math.floor(gy);
      let f1 = 9;
      let f2 = 9;
      let lx = 0;
      let ly = 0;
      let cell = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const wx = (((xi + dx) % C) + C) % C;
          const wy = (((yi + dy) % C) + C) % C;
          const px = xi + dx + 0.1 + hash(wx, wy, 1) * 0.8;
          const py = yi + dy + 0.1 + hash(wx, wy, 2) * 0.8;
          const d = Math.hypot(px - gx, py - gy);
          if (d < f1) {
            f2 = f1;
            f1 = d;
            lx = gx - px;
            ly = gy - py;
            cell = wy * C + wx;
          } else if (d < f2) f2 = d;
        }
      // each facet is a tilted plane
      const tx = hash(cell, 0, 3) * 2 - 1;
      const ty = hash(cell, 0, 4) * 2 - 1;
      const shade = hash(cell, 0, 5);
      const edge = 1 - sstep(0.0, 0.05, f2 - f1);
      const band = fbm2(u, v, 2, 9, 3, 212);
      const glint = sstep(0.62, 0.8, fbm(u, v, 4, 3, 213));
      // facets turned towards the camera and the lantern (towards −x, −y in texture space) look paler
      const facing = Math.max(0, -tx * 0.6 - ty * 0.6);
      let col = mix3(glass, sheen, Math.min(1, facing * 0.55 + shade * 0.2 + band * 0.12));
      col = mix3(col, rust, glint * 0.4);
      col = mix3(col, sheen, edge * 0.65);
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0]);
      img.data[i + 1] = Math.min(255, col[1]);
      img.data[i + 2] = Math.min(255, col[2]);
      img.data[i + 3] = 255;
      hgt[y * S + x] = (tx * lx + ty * ly) * 0.45 + shade * 0.15 + band * 0.04;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 3.2));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 2 };
}
