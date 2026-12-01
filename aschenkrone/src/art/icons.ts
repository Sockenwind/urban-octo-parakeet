import type { SkillId } from '../data/skills';
import { seededRandom } from './noise';
import type { IconKind, Item, Rarity } from '../items/types';
import { BASE_BY_ID } from '../data/bases';
import { RARITY_COLOR, hex } from './palette';


type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, string>();

function canvas(size: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function glowStroke(ctx: Ctx, color: string, width: number, blur: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function background(ctx: Ctx, S: number, tint: string): void {
  const g = ctx.createRadialGradient(S / 2, S * 0.55, 2, S / 2, S / 2, S * 0.7);
  g.addColorStop(0, tint);
  g.addColorStop(1, '#0b0908');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

/** Skill icons: glowing glyphs on a dark ground. Returns a data URL. */
export function skillIcon(id: SkillId | 'potion', S = 64): string {
  const key = 'skill:' + id;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(S);
  const m = S / 64;
  ctx.scale(m, m);
  switch (id) {
    case 'glutschlag': {
      background(ctx, 64, '#3a1a0a');
      glowStroke(ctx, '#ff9a3a', 5, 12);
      ctx.beginPath();
      ctx.arc(18, 50, 38, -1.45, -0.15);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#c8ccd0';
      ctx.beginPath();
      ctx.moveTo(14, 50);
      ctx.lineTo(48, 16);
      ctx.lineTo(52, 12);
      ctx.lineTo(50, 18);
      ctx.lineTo(17, 53);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b08d57';
      ctx.fillRect(10, 46, 12, 4);
      ctx.save();
      ctx.translate(16, 48);
      ctx.rotate(-Math.PI / 4);
      ctx.fillRect(-7, -2, 14, 4);
      ctx.restore();
      break;
    }
    case 'flammenwirbel': {
      background(ctx, 64, '#40180a');
      for (let k = 0; k < 3; k++) {
        glowStroke(ctx, ['#ff7a1a', '#ffb347', '#ffe2a8'][k], 4 - k, 10);
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const a = i / 10 + k * 2.1;
          const r = 4 + i * 0.42;
          const x = 32 + Math.cos(a) * r;
          const y = 32 + Math.sin(a) * r * 0.8;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'schildsturm': {
      background(ctx, 64, '#2a1c12');
      glowStroke(ctx, '#ffb347', 3, 8);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(6, 18 + i * 9);
        ctx.lineTo(22 - i * 2, 18 + i * 9);
        ctx.stroke();
      }
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#6a4a30';
      ctx.strokeStyle = '#b8bec4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, 12);
      ctx.lineTo(56, 12);
      ctx.lineTo(56, 34);
      ctx.quadraticCurveTo(56, 50, 41, 58);
      ctx.quadraticCurveTo(26, 50, 26, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff7a1a';
      ctx.shadowColor = '#ff7a1a';
      ctx.shadowBlur = 10;
      ctx.fillRect(39, 18, 4, 30);
      break;
    }
    case 'aschenschrei': {
      background(ctx, 64, '#2a1410');
      for (let i = 0; i < 4; i++) {
        glowStroke(ctx, i % 2 ? '#ff9a3a' : '#c2410c', 3, 8);
        ctx.beginPath();
        ctx.arc(14, 32, 10 + i * 10, -0.8, 0.8);
        ctx.stroke();
      }
      ctx.fillStyle = '#e8dcc0';
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(12, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0e0a';
      ctx.beginPath();
      ctx.ellipse(14, 34, 3, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'glutnova': {
      background(ctx, 64, '#5a240a');
      const rnd = seededRandom(9);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 ? 26 : 18 + rnd() * 6;
        glowStroke(ctx, i % 2 ? '#ffb347' : '#ff7a1a', 3, 10);
        ctx.beginPath();
        ctx.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7);
        ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 11);
      g.addColorStop(0, '#fff2d0');
      g.addColorStop(1, 'rgba(255,122,26,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(32, 32, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rolle': {
      background(ctx, 64, '#1e1a16');
      glowStroke(ctx, '#d8cdb5', 4, 6);
      ctx.beginPath();
      ctx.arc(30, 34, 16, Math.PI * 0.9, Math.PI * 2.35);
      ctx.stroke();
      ctx.fillStyle = '#d8cdb5';
      ctx.beginPath();
      ctx.moveTo(44, 46);
      ctx.lineTo(54, 40);
      ctx.lineTo(50, 54);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'potion': {
      background(ctx, 64, '#2a0a0c');
      ctx.fillStyle = '#5a4a3a';
      ctx.fillRect(27, 8, 10, 6);
      ctx.fillStyle = 'rgba(200,210,220,0.25)';
      ctx.strokeStyle = '#c8c0b0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 14);
      ctx.lineTo(36, 14);
      ctx.lineTo(36, 24);
      ctx.quadraticCurveTo(52, 30, 50, 44);
      ctx.quadraticCurveTo(48, 58, 32, 58);
      ctx.quadraticCurveTo(16, 58, 14, 44);
      ctx.quadraticCurveTo(12, 30, 28, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      const g = ctx.createLinearGradient(0, 30, 0, 58);
      g.addColorStop(0, '#d8262a');
      g.addColorStop(1, '#6e0f12');
      ctx.fillStyle = g;
      ctx.fillRect(10, 34, 44, 26);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(20, 38, 3, 10);
      break;
    }
  }
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

// ------------------------------------------------------------------ item icons


function shade(c: number, k: number): string {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * k));
  const b = Math.min(255, Math.round((c & 255) * k));
  return `rgb(${r},${g},${b})`;
}

function metalGrad(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, base: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, 1.55));
  g.addColorStop(0.45, shade(base, 1.0));
  g.addColorStop(0.55, shade(base, 0.7));
  g.addColorStop(1, shade(base, 1.2));
  return g;
}

function poly(ctx: Ctx, pts: number[][], fill: string | CanvasGradient, stroke = 'rgba(0,0,0,0.75)'): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function inlay(ctx: Ctx, rarity: Rarity, draw: () => void): void {
  if (rarity === 'common') return;
  ctx.save();
  const c = hex(RARITY_COLOR[rarity]);
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.shadowColor = c;
  ctx.shadowBlur = rarity === 'unique' ? 10 : 6;
  ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

function drawItem(ctx: Ctx, kind: IconKind, tint: number, rarity: Rarity, rnd: () => number): void {
  const wood = 0x6a4a30;
  const leather = 0x5a3a24;
  const brass = 0xb08d57;
  switch (kind) {
    case 'shortsword': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-4, -26], [4, -26], [4, 10], [0, 16], [-4, 10]].map(([x, y]) => [x, y - 2]), metalGrad(ctx, -4, 0, 4, 0, tint));
      inlay(ctx, rarity, () => ctx.fillRect(-1, -24, 2, 26));
      poly(ctx, [[-12, 8], [12, 8], [12, 12], [-12, 12]].map(([x, y]) => [x, y + 6]), shade(brass, 1));
      poly(ctx, [[-2.5, 18], [2.5, 18], [2.5, 28], [-2.5, 28]], shade(leather, 1));
      ctx.beginPath();
      ctx.arc(0, 30, 4, 0, Math.PI * 2);
      ctx.fillStyle = shade(brass, 1.1);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'axe': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 5);
      poly(ctx, [[-2.5, -24], [2.5, -24], [2.5, 28], [-2.5, 28]], shade(wood, 1.1));
      poly(ctx, [[2, -22], [20, -30], [24, -14], [20, 2], [2, -8]], metalGrad(ctx, 2, -30, 24, 2, tint));
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(21, -27);
        ctx.quadraticCurveTo(26, -14, 21, -1);
        ctx.stroke();
      });
      poly(ctx, [[-4, -20], [4, -20], [4, -12], [-4, -12]], shade(0x4a4e53, 1));
      ctx.restore();
      break;
    }
    case 'mace': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-2.5, -10], [2.5, -10], [2.5, 28], [-2.5, 28]], shade(leather, 1.1));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        poly(ctx, [[0, -18], [Math.cos(a) * 13, -18 + Math.sin(a) * 9], [Math.cos(a + 0.5) * 7, -18 + Math.sin(a + 0.5) * 6]], metalGrad(ctx, -12, -28, 12, -8, tint));
      }
      ctx.beginPath();
      ctx.arc(0, -18, 6, 0, Math.PI * 2);
      ctx.fillStyle = shade(tint, 0.9);
      ctx.fill();
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.arc(0, -18, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      break;
    }
    case 'hammer': {
      ctx.save();
      ctx.translate(32, 32);
      ctx.rotate(-Math.PI / 4);
      poly(ctx, [[-2.5, -14], [2.5, -14], [2.5, 30], [-2.5, 30]], shade(wood, 1.1));
      poly(ctx, [[-15, -28], [15, -28], [15, -12], [-15, -12]], metalGrad(ctx, -15, -28, 15, -12, tint));
      poly(ctx, [[-16, -22], [16, -22], [16, -18], [-16, -18]], shade(0x4a4e53, 1));
      inlay(ctx, rarity, () => ctx.fillRect(-12, -27, 24, 2.5));
      ctx.restore();
      break;
    }
    case 'helm':
    case 'pothelm': {
      if (kind === 'helm') {
        poly(ctx, [[12, 40], [52, 40], [56, 46], [8, 46]], shade(tint, 0.9));
        ctx.beginPath();
        ctx.ellipse(32, 40, 18, 22, 0, Math.PI, 0);
        ctx.fillStyle = metalGrad(ctx, 14, 18, 50, 40, tint);
        ctx.fill();
        ctx.stroke();
        poly(ctx, [[27, 22], [37, 22], [37, 32], [27, 32]], shade(0x4a4e53, 1));
        ctx.beginPath();
        ctx.arc(32, 27, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = rarity === 'common' ? '#3a3630' : '#ffb347';
        ctx.fill();
      } else {
        poly(ctx, [[16, 14], [48, 14], [50, 52], [14, 52]], metalGrad(ctx, 14, 0, 50, 0, tint));
        poly(ctx, [[14, 10], [50, 10], [48, 16], [16, 16]], shade(tint, 1.3));
        poly(ctx, [[18, 30], [46, 30], [46, 34], [18, 34]], '#120c08');
        poly(ctx, [[30, 34], [34, 34], [34, 48], [30, 48]], '#120c08');
      }
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(32, 12);
        ctx.lineTo(32, 20);
        ctx.stroke();
      });
      break;
    }
    case 'chest':
    case 'mail':
    case 'plate': {
      const body = [[18, 12], [26, 10], [32, 14], [38, 10], [46, 12], [56, 22], [50, 30], [46, 26], [46, 54], [18, 54], [18, 26], [14, 30], [8, 22]];
      poly(ctx, body, kind === 'plate' ? metalGrad(ctx, 10, 10, 54, 54, tint) : shade(tint, 1.05));
      if (kind === 'mail') {
        ctx.fillStyle = shade(tint, 0.6);
        for (let y = 18; y < 52; y += 4) for (let x = 20; x < 46; x += 4) if (((x + y) / 4) % 2 === 0) ctx.fillRect(x, y, 2, 2);
      } else if (kind === 'plate') {
        ctx.strokeStyle = shade(tint, 0.55);
        ctx.lineWidth = 2;
        for (const y of [30, 38, 46]) {
          ctx.beginPath();
          ctx.moveTo(19, y);
          ctx.quadraticCurveTo(32, y + 4, 45, y);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = shade(tint, 0.6);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(32, 16);
        ctx.lineTo(32, 52);
        ctx.stroke();
        poly(ctx, [[18, 40], [46, 40], [46, 44], [18, 44]], shade(0x2a1a10, 1));
      }
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(26, 22);
        ctx.lineTo(32, 28);
        ctx.lineTo(38, 22);
        ctx.stroke();
      });
      break;
    }
    case 'boots':
    case 'ironboots': {
      const fill = kind === 'ironboots' ? metalGrad(ctx, 0, 10, 0, 54, tint) : shade(tint, 1.1);
      poly(ctx, [[14, 10], [30, 10], [30, 40], [44, 42], [50, 48], [50, 54], [12, 54], [12, 40]], fill);
      poly(ctx, [[12, 50], [50, 50], [50, 54], [12, 54]], shade(0x1e140c, 1));
      poly(ctx, [[13, 10], [31, 10], [31, 15], [13, 15]], shade(tint, 0.7));
      inlay(ctx, rarity, () => {
        ctx.beginPath();
        ctx.moveTo(16, 24);
        ctx.lineTo(28, 24);
        ctx.stroke();
      });
      break;
    }
    case 'ring': {
      ctx.lineWidth = 6;
      ctx.strokeStyle = metalGrad(ctx, 14, 18, 50, 54, tint);
      ctx.beginPath();
      ctx.ellipse(32, 38, 15, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.stroke();
      const gems = ['#c8202a', '#3a7cff', '#3ac86a', '#ffd84a', '#b07cff', '#ff7a1a'];
      const gem = rarity === 'common' ? '#5a5048' : gems[Math.floor(rnd() * gems.length)];
      ctx.save();
      ctx.shadowColor = gem;
      ctx.shadowBlur = rarity === 'common' ? 0 : 10;
      poly(ctx, [[32, 14], [40, 22], [32, 30], [24, 22]], gem);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(29, 18, 3, 3);
      break;
    }
    case 'lantern': {
      ctx.strokeStyle = shade(tint, 1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(32, 10, 5, Math.PI, 0);
      ctx.stroke();
      poly(ctx, [[22, 14], [42, 14], [46, 20], [18, 20]], shade(tint, 1.1));
      const g = ctx.createRadialGradient(32, 38, 1, 32, 38, 16);
      const fc = rarity === 'common' ? '#ff9a3a' : hex(RARITY_COLOR[rarity]);
      g.addColorStop(0, '#fff2d0');
      g.addColorStop(0.4, fc);
      g.addColorStop(1, 'rgba(40,20,10,0.6)');
      poly(ctx, [[20, 20], [44, 20], [44, 52], [20, 52]], g, shade(tint, 0.9));
      ctx.strokeStyle = shade(tint, 0.8);
      ctx.lineWidth = 2;
      for (const x of [26, 32, 38]) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 52);
        ctx.stroke();
      }
      poly(ctx, [[16, 52], [48, 52], [44, 58], [20, 58]], shade(tint, 1.1));
      break;
    }
    case 'potion':
      break;
  }
}

/** Procedural item icon (data URL, cached per item). */
export function itemIcon(item: Item, S = 64): string {
  const key = `item:${item.uid}:${S}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const base = BASE_BY_ID[item.base];
  const [c, ctx] = canvas(S);
  ctx.scale(S / 64, S / 64);
  const tints: Record<Rarity, string> = { common: '#1a1614', magic: '#121a30', rare: '#2a2410', unique: '#3a1a08' };
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 44);
  g.addColorStop(0, tints[item.rarity]);
  g.addColorStop(1, '#070605');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const rnd = seededRandom(item.seed || 1);
  const hue = 0.9 + rnd() * 0.2;
  const t = base.tint;
  const tint = (Math.min(255, ((t >> 16) & 255) * hue) << 16) | (Math.min(255, ((t >> 8) & 255) * hue) << 8) | Math.min(255, (t & 255) * hue);
  drawItem(ctx, base.icon, tint, item.rarity, rnd);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
