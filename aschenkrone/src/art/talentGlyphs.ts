import type { TalentId } from '../data/talents';
import type { Ctx } from './icons';
import { WEAVER_GLYPH } from './weaverGlyphs';

/** The glyphs of the talents, drawn on a 64-unit square (see `talentIcons.ts`). */

export interface Ink {
  /** glyph lines */
  ink: string;
  /** glow and fills */
  glow: string;
  /** dark ground in the middle of the icon */
  ground: string;
  /** glass of the branch window, light to dark */
  glass: [string, string, string];
}

const SMOKE = '#8a7c68';

export function pen(c: Ctx, k: Ink, width = 3): void {
  c.strokeStyle = k.ink;
  c.fillStyle = k.glow;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = k.glow;
  c.shadowBlur = 8;
}

/** Stroke the current path, with a faint fill of the glow colour first. */
export function inked(c: Ctx, fill = 0.3): void {
  c.globalAlpha = fill;
  c.fill();
  c.globalAlpha = 1;
  c.stroke();
}

export function heart(c: Ctx, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y + s * 0.9);
  c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.15, x, y - s * 0.4);
  c.bezierCurveTo(x + s * 0.7, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  c.closePath();
}

/** A flame standing on (x, base), `h` high and `w` wide. */
export function flame(c: Ctx, x: number, base: number, h: number, w: number): void {
  c.beginPath();
  c.moveTo(x, base - h);
  c.quadraticCurveTo(x - w * 1.2, base - h * 0.4, x - w * 0.6, base - h * 0.08);
  c.quadraticCurveTo(x, base + h * 0.08, x + w * 0.6, base - h * 0.08);
  c.quadraticCurveTo(x + w * 1.2, base - h * 0.4, x, base - h);
  c.closePath();
}

export function shield(c: Ctx, x: number, top: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x - w / 2, top);
  c.lineTo(x + w / 2, top);
  c.lineTo(x + w / 2, top + h * 0.45);
  c.quadraticCurveTo(x + w / 2, top + h * 0.85, x, top + h);
  c.quadraticCurveTo(x - w / 2, top + h * 0.85, x - w / 2, top + h * 0.45);
  c.closePath();
}

export function line(c: Ctx, ...p: number[]): void {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}

export function dot(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

export function crossedBlades(c: Ctx, k: Ink): void {
  for (const s of [-1, 1]) {
    c.save();
    c.translate(32, 32);
    c.rotate(s * 0.7);
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(3, -16);
    c.lineTo(3, 10);
    c.lineTo(-3, 10);
    c.lineTo(-3, -16);
    c.closePath();
    inked(c, 0.5);
    line(c, -8, 10, 8, 10);
    line(c, 0, 10, 0, 19);
    c.restore();
  }
  pen(c, k);
}

export const GLYPH: Record<TalentId, (c: Ctx, k: Ink) => void> = {
  ...WEAVER_GLYPH,
  zaeheHaut: (c) => {
    heart(c, 32, 34, 14);
    inked(c, 0.45);
  },
  eisenhaut: (c, k) => {
    c.beginPath();
    c.moveTo(17, 17);
    c.lineTo(26, 14);
    c.quadraticCurveTo(32, 21, 38, 14);
    c.lineTo(47, 17);
    c.lineTo(48, 31);
    c.quadraticCurveTo(46, 45, 40, 51);
    c.lineTo(24, 51);
    c.quadraticCurveTo(18, 45, 16, 31);
    c.closePath();
    inked(c);
    line(c, 32, 23, 32, 48);
    dot(c, 23, 23, 1.8, k.ink);
    dot(c, 41, 23, 1.8, k.ink);
  },
  sturmbrecher: (c) => {
    for (let i = 0; i < 3; i++) line(c, 8 + i * 2, 25 + i * 7, 20, 25 + i * 7);
    shield(c, 37, 15, 24, 34);
    inked(c);
  },
  feldscher: (c, k) => {
    c.beginPath();
    c.moveTo(28, 16);
    c.lineTo(28, 28);
    c.arc(32, 40, 13, Math.PI * 1.36, Math.PI * 1.64, true);
    c.lineTo(36, 16);
    c.stroke();
    c.beginPath();
    c.arc(32, 40, 13, 0, Math.PI * 2);
    c.globalAlpha = 0.3;
    c.fill();
    c.globalAlpha = 1;
    line(c, 25, 16, 39, 16);
    c.strokeStyle = k.ink;
    c.lineWidth = 4;
    line(c, 32, 34, 32, 46);
    line(c, 26, 40, 38, 40);
  },
  aschenmantel: (c) => {
    shield(c, 20, 21, 18, 24);
    inked(c);
    for (const r of [16, 23, 30]) {
      c.beginPath();
      c.arc(22, 33, r, -0.7, 0.7);
      c.stroke();
    }
  },
  standhaft: (c) => {
    c.beginPath();
    c.moveTo(29.5, 19);
    c.lineTo(34.5, 19);
    c.lineTo(33, 46);
    c.lineTo(31, 46);
    c.closePath();
    inked(c, 0.6);
    line(c, 22, 19, 42, 19);
    line(c, 32, 19, 32, 12);
    line(c, 12, 48, 52, 48);
    line(c, 24, 48, 20, 54);
    line(c, 41, 48, 45, 54);
  },
  letzteBastion: (c, k) => {
    // a tower with three merlons
    const top: number[] = [20, 16, 25, 16, 25, 21, 29.5, 21, 29.5, 16, 34.5, 16, 34.5, 21, 39, 21, 39, 16, 44, 16];
    c.beginPath();
    c.moveTo(20, 52);
    for (let i = 0; i < top.length; i += 2) c.lineTo(top[i], top[i + 1]);
    c.lineTo(44, 52);
    c.closePath();
    inked(c);
    c.beginPath();
    c.moveTo(28, 52);
    c.lineTo(28, 45);
    c.arc(32, 45, 4, Math.PI, 0);
    c.lineTo(36, 52);
    c.stroke();
    c.strokeStyle = k.glow;
    line(c, 32, 28, 32, 35);
  },
  eiserneWacht: (c, k) => {
    c.beginPath();
    c.moveTo(18, 47);
    c.lineTo(18, 30);
    c.quadraticCurveTo(18, 14, 32, 14);
    c.quadraticCurveTo(46, 14, 46, 30);
    c.lineTo(46, 47);
    c.lineTo(38, 51);
    c.lineTo(26, 51);
    c.closePath();
    inked(c);
    c.strokeStyle = k.glow;
    c.lineWidth = 4;
    line(c, 22, 31, 42, 31);
    line(c, 32, 31, 32, 43);
  },
  glutherz: (c, k) => {
    heart(c, 32, 34, 14);
    c.stroke();
    flame(c, 32, 42, 17, 6);
    c.fillStyle = k.ink;
    c.fill();
  },
  funkenflug: (c, k) => {
    for (let i = 0; i < 6; i++) {
      const x = 14 + i * 7;
      const y = 50 - i * 6.5 + (i % 2) * 5;
      const s = 2 + (i % 3);
      c.strokeStyle = k.glow;
      c.lineWidth = 1.5;
      line(c, x - 5, y + 6, x, y);
      c.fillStyle = k.ink;
      c.beginPath();
      c.moveTo(x, y - s);
      c.lineTo(x + s, y);
      c.lineTo(x, y + s);
      c.lineTo(x - s, y);
      c.closePath();
      c.fill();
    }
  },
  feuersbrunst: (c) => {
    c.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = i / 12;
      const r = 3 + i * 0.25;
      const x = 32 + Math.cos(a) * r;
      const y = 32 + Math.sin(a) * r * 0.85;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  },
  schwelbrand: (c, k) => {
    c.beginPath();
    c.moveTo(19, 47);
    c.lineTo(25, 38);
    c.lineTo(36, 36);
    c.lineTo(45, 41);
    c.lineTo(47, 49);
    c.lineTo(38, 53);
    c.lineTo(25, 53);
    c.closePath();
    inked(c, 0.55);
    c.strokeStyle = k.ink;
    line(c, 28, 42, 32, 49);
    line(c, 37, 40, 39, 47);
    c.strokeStyle = SMOKE;
    c.shadowBlur = 0;
    c.lineWidth = 2.5;
    for (const [x, d] of [
      [28, -1],
      [38, 1],
    ]) {
      c.beginPath();
      c.moveTo(x, 33);
      c.bezierCurveTo(x - 7 * d, 27, x + 7 * d, 20, x - 2 * d, 11);
      c.stroke();
    }
  },
  sparflamme: (c, k) => {
    c.beginPath();
    c.rect(26, 32, 12, 20);
    inked(c, 0.25);
    line(c, 32, 32, 32, 28);
    flame(c, 32, 29, 14, 5);
    c.fillStyle = k.ink;
    c.fill();
  },
  sonnenkern: (c, k) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 ? 17 : 22;
      line(c, 32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12, 32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    dot(c, 32, 32, 8, k.ink);
  },
  aschenphoenix: (c, k) => {
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(32, 33);
      c.quadraticCurveTo(32 + s * 10, 16, 32 + s * 22, 14);
      c.quadraticCurveTo(32 + s * 17, 24, 32 + s * 19, 29);
      c.quadraticCurveTo(32 + s * 10, 30, 32, 38);
      inked(c, 0.4);
    }
    line(c, 32, 24, 32, 42);
    dot(c, 32, 21, 3, k.ink);
    for (const [x, h] of [
      [32, 14],
      [26, 9],
      [38, 9],
    ]) {
      flame(c, x, 54, h, 3.5);
      c.fillStyle = k.glow;
      c.fill();
    }
  },
  flammenmeer: (c, k) => {
    for (const [x, h, w] of [
      [20, 22, 6],
      [32, 30, 8],
      [44, 22, 6],
    ]) {
      flame(c, x, 48, h, w);
      inked(c, 0.45);
    }
    c.strokeStyle = k.ink;
    c.beginPath();
    for (let x = 10; x <= 54; x += 2) {
      const y = 52 + Math.sin(x * 0.45) * 2;
      if (x === 10) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  },
  wucht: (c) => {
    // a hammer coming down, the blow flying off both sides
    line(c, 32, 11, 32, 34);
    c.beginPath();
    c.rect(20, 34, 24, 12);
    inked(c, 0.5);
    line(c, 14, 51, 50, 51);
    line(c, 15, 42, 8, 38);
    line(c, 14, 47, 7, 47);
    line(c, 49, 42, 56, 38);
    line(c, 50, 47, 57, 47);
  },
  falkenauge: (c, k) => {
    c.beginPath();
    c.moveTo(10, 32);
    c.quadraticCurveTo(32, 12, 54, 32);
    c.quadraticCurveTo(32, 52, 10, 32);
    c.closePath();
    inked(c, 0.2);
    c.beginPath();
    c.arc(32, 32, 8, 0, Math.PI * 2);
    c.stroke();
    dot(c, 32, 32, 3.5, k.ink);
  },
  raserei: (c) => {
    c.lineWidth = 4.5;
    line(c, 17, 19, 29, 32, 17, 45);
    line(c, 32, 19, 44, 32, 32, 45);
  },
  henkershand: (c) => {
    line(c, 23, 54, 37, 11);
    c.beginPath();
    c.moveTo(35, 15);
    c.lineTo(44, 12);
    c.quadraticCurveTo(55, 25, 46, 37);
    c.lineTo(32, 27);
    c.closePath();
    inked(c, 0.5);
  },
  blutdurst: (c, k) => {
    c.beginPath();
    c.moveTo(32, 12);
    c.quadraticCurveTo(46, 29, 46, 39);
    c.arc(32, 39, 14, 0, Math.PI);
    c.quadraticCurveTo(18, 29, 32, 12);
    c.closePath();
    inked(c, 0.5);
    c.strokeStyle = k.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(32, 39, 8, Math.PI * 0.6, Math.PI * 0.95);
    c.stroke();
  },
  brecher: (c, k) => {
    shield(c, 32, 13, 32, 40);
    inked(c, 0.2);
    c.strokeStyle = k.ink;
    c.lineWidth = 3.5;
    line(c, 35, 13, 29, 24, 36, 31, 28, 41, 32, 52);
  },
  todesstoss: (c, k) => {
    c.beginPath();
    c.arc(32, 28, 14, Math.PI * 0.78, Math.PI * 0.22);
    c.lineTo(39, 44);
    c.lineTo(25, 44);
    c.closePath();
    inked(c, 0.35);
    line(c, 26, 44, 26, 50, 38, 50, 38, 44);
    line(c, 30, 44, 30, 50);
    line(c, 34, 44, 34, 50);
    dot(c, 26.5, 29, 4, k.ink);
    dot(c, 37.5, 29, 4, k.ink);
  },
  blutrausch: (c, k) => {
    c.lineWidth = 3.5;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(22 + i * 8, 13 + i * 2);
      c.quadraticCurveTo(31 + i * 8, 28, 34 + i * 8, 47 - i * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(19, 34);
    c.quadraticCurveTo(24, 40, 24, 43);
    c.arc(19, 43, 5, 0, Math.PI);
    c.quadraticCurveTo(14, 40, 19, 34);
    c.fillStyle = k.glow;
    c.fill();
  },
};

