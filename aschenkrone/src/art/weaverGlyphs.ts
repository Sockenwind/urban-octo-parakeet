import type { WeaverTalentId } from '../data/talents';
import type { Ctx } from './icons';
import { dot, flame, heart, inked, line, shield, type Ink } from './talentGlyphs';

// Glyphs of the Lichtweberin's talents (Brennpunkt, Spiegel, Morgenrot), drawn like the knight's
// on a 64-unit square: lenses, rays, prisms and suns.

function rays(c: Ctx, x: number, y: number, r0: number, r1: number, n: number, start = 0): void {
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2;
    line(c, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
}

function disc(c: Ctx, x: number, y: number, r: number, fill = 0.35): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  inked(c, fill);
}

function tri(c: Ctx, x: number, y: number, r: number, rot = -Math.PI / 2): void {
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * Math.PI * 2;
    if (i) c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

function lens(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x, y - h);
  c.quadraticCurveTo(x + w, y, x, y + h);
  c.quadraticCurveTo(x - w, y, x, y - h);
  c.closePath();
}

function eye(c: Ctx, x: number, y: number, w: number): void {
  c.beginPath();
  c.moveTo(x - w, y);
  c.quadraticCurveTo(x, y - w * 0.75, x + w, y);
  c.quadraticCurveTo(x, y + w * 0.75, x - w, y);
  c.closePath();
}

/** The sun rising over a horizon at `y`. */
function sunrise(c: Ctx, y: number, r: number): void {
  c.beginPath();
  c.arc(32, y, r, Math.PI, 0);
  c.closePath();
  inked(c, 0.4);
  line(c, 10, y, 54, y);
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    line(c, 32 + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4), 32 + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
  }
}

export const WEAVER_GLYPH: Record<WeaverTalentId, (c: Ctx, k: Ink) => void> = {
  // ---- Brennpunkt
  sammellinse: (c, k) => {
    lens(c, 24, 32, 12, 18);
    inked(c, 0.3);
    for (const y of [20, 32, 44]) line(c, 8, y, 24, y);
    for (const y of [22, 32, 42]) line(c, 28, y, 48, 32);
    dot(c, 49, 32, 3.5, k.ink);
  },
  scharfblick: (c, k) => {
    eye(c, 32, 32, 20);
    inked(c, 0.25);
    c.lineWidth = 2;
    rays(c, 32, 32, 3, 9, 8);
    dot(c, 32, 32, 3, k.ink);
  },
  durchschlag: (c, k) => {
    disc(c, 32, 32, 10, 0.2);
    c.lineWidth = 3.5;
    line(c, 8, 50, 56, 14);
    c.beginPath();
    c.moveTo(58, 12);
    c.lineTo(48, 15);
    c.lineTo(53, 20);
    c.closePath();
    c.fillStyle = k.ink;
    c.fill();
  },
  grelle: (c, k) => {
    c.lineWidth = 3.5;
    rays(c, 32, 32, 6, 22, 4, Math.PI / 4);
    c.lineWidth = 2.5;
    rays(c, 32, 32, 6, 15, 4);
    dot(c, 32, 32, 5, k.ink);
  },
  glutlinse: (c) => {
    lens(c, 32, 32, 18, 22);
    inked(c, 0.2);
    flame(c, 32, 42, 18, 7);
    inked(c, 0.5);
  },
  blendglanz: (c, k) => {
    eye(c, 32, 36, 18);
    inked(c, 0.2);
    dot(c, 32, 36, 4, k.ink);
    c.lineWidth = 2.5;
    rays(c, 32, 16, 3, 9, 6, Math.PI / 6);
    line(c, 18, 50, 46, 22);
  },
  weissesLicht: (c, k) => {
    disc(c, 32, 32, 10, 0.6);
    c.lineWidth = 3;
    rays(c, 32, 32, 14, 26, 8);
    c.lineWidth = 2;
    rays(c, 32, 32, 14, 20, 8, Math.PI / 8);
    dot(c, 32, 32, 4, k.ink);
  },
  lichtbuendel: (c) => {
    c.lineWidth = 2.5;
    for (const y of [16, 32, 48]) line(c, 8, y, 30, 32);
    c.lineWidth = 7;
    line(c, 30, 32, 56, 32);
    c.lineWidth = 2;
    c.strokeStyle = '#ffffff';
    line(c, 30, 32, 56, 32);
  },
  // ---- Spiegel
  glashaut: (c) => {
    heart(c, 32, 34, 14);
    inked(c, 0.35);
    c.lineWidth = 1.5;
    line(c, 32, 24, 24, 34, 32, 47);
    line(c, 32, 24, 40, 34, 32, 47);
  },
  salzpanzer: (c) => {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      if (i) c.lineTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20);
      else c.moveTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20);
    }
    c.closePath();
    inked(c, 0.3);
    c.lineWidth = 1.8;
    rays(c, 32, 32, 0, 20, 6, Math.PI / 6);
  },
  spiegelbahn: (c) => {
    c.lineWidth = 2;
    c.beginPath();
    c.arc(32, 32, 17, 0.3, Math.PI * 2 - 0.3);
    c.stroke();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
      tri(c, 32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17, 7, a);
      inked(c, 0.5);
    }
  },
  leichtfuss: (c, k) => {
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(12, 50);
    c.quadraticCurveTo(26, 6, 46, 36);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 2;
    rays(c, 47, 40, 4, 10, 6);
    dot(c, 47, 40, 3, k.ink);
  },
  klarsicht: (c) => {
    shield(c, 32, 12, 30, 40);
    inked(c, 0.25);
    c.lineWidth = 1.8;
    line(c, 17, 24, 32, 31, 47, 24);
    line(c, 32, 31, 32, 52);
    line(c, 21, 40, 32, 31, 43, 40);
  },
  heilschein: (c, k) => {
    c.beginPath();
    c.arc(32, 40, 11, 0, Math.PI * 2);
    inked(c, 0.35);
    line(c, 28, 22, 28, 30);
    line(c, 36, 22, 36, 30);
    line(c, 26, 22, 38, 22);
    c.lineWidth = 2;
    rays(c, 32, 40, 14, 20, 6, Math.PI / 6);
    c.strokeStyle = k.ink;
    c.lineWidth = 3;
    line(c, 32, 35, 32, 45);
    line(c, 27, 40, 37, 40);
  },
  glaeserneHaut: (c) => {
    shield(c, 32, 10, 32, 44);
    inked(c, 0.3);
    c.lineWidth = 2;
    line(c, 30, 10, 35, 22, 27, 31, 36, 40, 31, 54);
    line(c, 27, 31, 18, 28);
    line(c, 36, 40, 46, 37);
  },
  scherbenwall: (c) => {
    for (const [x, y, r, a] of [[18, 40, 9, -1.4], [32, 30, 11, -1.7], [46, 40, 9, -1.8], [25, 20, 6, -1.2], [41, 19, 6, -2]] as const) {
      tri(c, x, y, r, a);
      inked(c, 0.45);
    }
    line(c, 8, 52, 56, 52);
  },
  // ---- Morgenrot
  morgenglut: (c) => {
    sunrise(c, 44, 12);
    flame(c, 32, 42, 12, 5);
    inked(c, 0.6);
  },
  funkenfaden: (c, k) => {
    c.lineWidth = 3;
    line(c, 12, 46, 50, 18);
    for (const [x, y] of [[18, 34], [26, 44], [30, 30], [38, 38], [22, 52]]) dot(c, x, y, 2.2, k.glow);
    dot(c, 50, 18, 4, k.ink);
  },
  lichtweite: (c, k) => {
    dot(c, 32, 44, 5, k.ink);
    c.lineWidth = 2.5;
    for (const r of [10, 18, 26]) {
      c.beginPath();
      c.arc(32, 44, r, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
    }
  },
  lichtsparer: (c) => {
    flame(c, 32, 46, 26, 10);
    inked(c, 0.25);
    flame(c, 32, 46, 12, 5);
    inked(c, 0.6);
    line(c, 14, 52, 50, 52);
  },
  hochmittag: (c, k) => {
    disc(c, 32, 18, 8, 0.6);
    c.lineWidth = 2;
    rays(c, 32, 18, 11, 15, 8);
    c.lineWidth = 3;
    for (const x of [24, 32, 40]) line(c, x, 30, x, 52);
    dot(c, 32, 18, 3, k.ink);
  },
  strahlkraft: (c, k) => {
    disc(c, 32, 32, 9, 0.5);
    c.lineWidth = 5;
    rays(c, 32, 32, 13, 24, 4);
    c.lineWidth = 2.5;
    rays(c, 32, 32, 13, 20, 4, Math.PI / 4);
    dot(c, 32, 32, 3.5, k.ink);
  },
  sonnenaufgang: (c, k) => {
    sunrise(c, 40, 15);
    c.lineWidth = 2;
    line(c, 16, 48, 48, 48);
    line(c, 22, 54, 42, 54);
    dot(c, 32, 33, 3.5, k.ink);
  },
  lichtquell: (c, k) => {
    c.beginPath();
    c.moveTo(24, 52);
    c.lineTo(40, 52);
    c.lineTo(37, 36);
    c.lineTo(27, 36);
    c.closePath();
    inked(c, 0.35);
    line(c, 27, 36, 32, 31, 37, 36);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(32, 30);
    c.quadraticCurveTo(22, 12, 14, 26);
    c.moveTo(32, 30);
    c.quadraticCurveTo(42, 12, 50, 26);
    c.stroke();
    for (const [x, y] of [[14, 30], [50, 30], [32, 14]]) dot(c, x, y, 2.5, k.ink);
  },
};
