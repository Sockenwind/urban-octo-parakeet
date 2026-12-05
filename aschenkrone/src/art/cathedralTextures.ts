import { fbm, fbm2 } from './noise';
import { PAL } from './palette';
import { cache, finishColor, finishData, makeCanvas, mix3, normalFromHeight, rgb, sstep, type SurfaceTextures } from './textures';

// Surfaces of the sunken sun cathedral (act 2): a chequered marble floor and walls of cut ashlar –
// built stone, where the mine had raw rock.

const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Marble floor: one-metre slabs in a pale/dark chequer, veined, worn and cracked. Covers 4×4 m. */
export function marbleTextures(): SurfaceTextures {
  const key = 'marble';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 4 };
  const S = 512;
  const T = S / 4;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const pale = rgb(PAL.marble);
  const dark = rgb(PAL.marbleDark);
  const vein = rgb(PAL.marbleVein);
  const grout = rgb(0x181512);
  const grime = rgb(0x2a241e);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const tx = Math.floor(x / T);
      const ty = Math.floor(y / T);
      const lx = (x % T) / T;
      const ly = (y % T) / T;
      const r = hash(tx, ty);
      const light = (tx + ty) % 2 === 0;
      // slab edge: a bevel a few pixels wide, the grout between
      const e = Math.min(lx, ly, 1 - lx, 1 - ly) * T;
      const slab = sstep(1.2, 3.2, e);
      // veins: turbulent lines, each slab cut from a different part of the block
      const o = r * 7.3;
      const vn = fbm2(u + o, v + o * 0.6, 3, 5, 5, light ? 91 : 92);
      const veinA = 1 - sstep(0.0, light ? 0.02 : 0.012, Math.abs(vn - 0.5));
      const cloud = fbm(u + o, v, 6, 4, 93);
      const fine = fbm(u, v, 64, 2, 94);
      const wear = sstep(0.55, 0.85, fbm(u, v, 3, 3, 95));
      const crackN = fbm(u + o * 0.3, v, 5, 4, 96);
      const crack = r > 0.72 ? 1 - sstep(0.0, 0.01, Math.abs(crackN - 0.5)) : 0;
      let col = light ? mix3(pale, mix3(pale, dark, 0.25), cloud * 0.7) : mix3(dark, mix3(dark, pale, 0.2), cloud * 0.6);
      col = mix3(col, light ? vein : mix3(vein, pale, 0.35), veinA * (light ? 0.75 : 0.55));
      col = mix3(col, grime, wear * 0.35 + (1 - sstep(2, 10, e)) * 0.25);
      col = mix3(col, grout, crack * 0.8);
      col = mix3(grout, col, slab);
      const shade = (0.86 + fine * 0.22) * (0.94 + r * 0.12);
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      hgt[y * S + x] = slab * 0.8 + fine * 0.05 - crack * 0.4 - wear * 0.05 + r * 0.06;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 2.6));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 4 };
}

/** Ashlar: courses of cut blocks half a metre high, joints offset, chipped edges and soot. Covers 2×2 m. */
export function ashlarTextures(): SurfaceTextures {
  const key = 'ashlar';
  if (cache.has(key)) return { map: cache.get(key)!, normalMap: cache.get(key + 'N')!, span: 2 };
  const S = 256;
  const CH = S / 4;
  const BW = S / 2;
  const [c, ctx] = makeCanvas(S, S);
  const img = ctx.createImageData(S, S);
  const hgt = new Float32Array(S * S);
  const stone = rgb(PAL.ashlar);
  const pale = rgb(PAL.marble);
  const mortar = rgb(0x1e1a16);
  const soot = rgb(0x141110);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const course = Math.floor(y / CH);
      const sx = (x + (course % 2) * (BW / 2)) % S;
      const block = Math.floor(sx / BW);
      const lx = (sx % BW) / BW;
      const ly = (y % CH) / CH;
      const r = hash(block, course);
      const chip = fbm(u, v, 24, 2, 81) * 3;
      const e = Math.min(lx * BW, (1 - lx) * BW, ly * CH, (1 - ly) * CH) - chip;
      const face = sstep(0.5, 2.6, e);
      const rough = fbm(u, v, 16, 3, 82);
      const fine = fbm(u, v, 48, 2, 83);
      const sooty = sstep(0.5, 0.8, fbm2(u, v, 2, 3, 3, 84));
      let col = mix3(stone, pale, 0.15 + r * 0.25 + rough * 0.15);
      col = mix3(col, soot, sooty * 0.45);
      col = mix3(mortar, col, face);
      const shade = 0.8 + fine * 0.3;
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * shade);
      img.data[i + 1] = Math.min(255, col[1] * shade);
      img.data[i + 2] = Math.min(255, col[2] * shade);
      img.data[i + 3] = 255;
      hgt[y * S + x] = face * (0.7 + r * 0.1) + rough * 0.25 + fine * 0.1;
    }
  ctx.putImageData(img, 0, 0);
  const map = finishColor(c);
  const normalMap = finishData(normalFromHeight(hgt, S, S, 3.4));
  cache.set(key, map);
  cache.set(key + 'N', normalMap);
  return { map, normalMap, span: 2 };
}
